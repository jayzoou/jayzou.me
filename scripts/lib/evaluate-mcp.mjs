import assert from 'node:assert/strict'
import { publicArticles } from '../../server/src/articleSearch.ts'
import { sourceReference } from '../../shared/ai/contracts.ts'
import { withArticleClient, lookup } from './aju-client.mjs'

export async function evaluateMcp(knowledge) {
  await withArticleClient(async (client, tools) => {
    assert.deepEqual(tools.map(t => t.name).sort(), ['list_experiments', 'read_article_section', 'search_articles'])
    assert.ok(tools.every(t => t.outputSchema && !t.annotations.openWorldHint && !t.annotations.destructiveHint))
    const call = (name, args) => client.callTool({ name, arguments: args })
    const cases = [
      ['打开 RAG 教程的检查引用', 'library', 'rag-number'],
      ['给阿橘点，只有芝麻涨', 'album', 'like-album'],
      ['为什么两个点赞按钮的数字会一起变？', 'counter', 'like-counters'],
      ['Agent 超时和取消', 'timeout', 'agent-cancel'],
    ]
    const refs = []
    for (const [query, id, anchor] of cases) {
      const results = await lookup(client, query)
      const web = publicArticles(knowledge, query, process.env.AI_SECTION_SEARCH !== 'false')
      assert.deepEqual(results.map(r => r.reference), web.map(sourceReference))
      assert.equal(results[0].excerpt, web[0].excerpt)
      assert.equal(results[0].experiments[0].id, id)
      assert.equal(results[0].experiments[0].url, 'https://jayzou.me' + web[0].path + '#' + anchor)
      refs.push(results[0].reference)
    }
    assert.deepEqual(await lookup(client, '如何做红烧肉？'), [])
    const invalid = async (name, args, reason) => {
      const result = await call(name, args)
      assert.ok(result.isError && !result.structuredContent)
      assert.match(result.content[0].text, reason)
    }
    for (const args of [{ query: '   ' }, { query: 'x'.repeat(201) }, { query: 'RAG', history: [] }])
      await invalid('search_articles', args, /-32602/)
    for (const name of ['read_article_section', 'list_experiments']) {
      const ref = refs[0]
      for (const patch of [{ path: '../../server/.env' }, { path: 'https://example.org' },
        { anchor: 'x'.repeat(129) }, { file: 'profile.json' }, { chunkId: undefined }])
        await invalid(name, { ...ref, ...patch }, /-32602/)
      for (const patch of [{ path: '/posts/js_core/execution_context/' }, { chunkId: refs[1].chunkId }, { anchor: 'missing' }])
        await invalid(name, { ...ref, ...patch }, /REFERENCE_NOT_FOUND/)
      await invalid(name, { ...ref, version: '0'.repeat(20) }, /STALE_VERSION/)
    }
    const controller = new AbortController()
    const pending = client.callTool({ name: 'read_article_section', arguments: refs[0] }, undefined, { signal: controller.signal })
    controller.abort()
    await assert.rejects(pending, /AbortError/)
    assert.deepEqual((await call('read_article_section', refs[1])).structuredContent.reference, refs[1])
  })
  console.log('Verified MCP stdio discovery, 4 web references and labs, scope, stale IDs and cancellation')
}
