import assert from 'node:assert/strict'
import { ragPath, paths, revision } from '../../shared/ai/rag.ts'
import { decodeView } from '../../src/lib/ragView.ts'
import { createApp } from '../../server/src/app.ts'
import { readConfig } from '../../server/src/config.ts'
import { createLiveService } from '../../server/src/llm.ts'
import { chunk, readReply, sse } from '../../server/tests/chatTest.ts'
import { findArticles } from '../../server/src/articleSearch.ts'
import { retrieve } from '../../server/src/retrieval.ts'
import { resolveSources } from '../../server/src/knowledge.ts'

// Exercise the same published snapshot in routing, provider input and browser view decoding.
export async function evaluateDiscovery(store) {
  const knowledge = await store.snapshot()
  const context = { knowledge: store, profile: { name: 'Jay', intro: '', skills: [], experience: [], education: [], projects: [], links: [] } }
  const config = readConfig({ NODE_ENV: 'development', BAILIAN_API_KEY: 'fixture', AI_USAGE_DB: ':memory:' })
  const requests = []
  const app = createApp(context, config, createLiveService(context, config, async (_, init) => {
    requests.push(JSON.parse(init.body))
    return sse(chunk({ content: '收到' }), chunk({}, 'stop'))
  }))
  async function ask(text, count, previousSources) {
    requests.length = 0
    const reply = await readReply(app, [{ role: 'user', id: '1', parts: [{ type: 'text', text }] }], '/api/chat', { previousSources })
    assert.equal(requests.length, count, text)
    const list = reply.parts.find(part => part.type === 'tool-recommendArticles')?.output?.articles
    const [first] = list ?? []
    if (first) {
      assert.equal(first.version, knowledge.version)
      assert.equal(resolveSources(knowledge, [first])[0]?.excerpt, first.excerpt)
    }
    return { first, text: reply.parts.filter(part => part.type === 'text').map(p => p.text).join(''),
      refs: reply.metadata?.references, recovery: reply.metadata?.recovery, comparison: reply.metadata?.comparison,
      verification: reply.metadata?.verification, system: requests[0]?.messages[0].content }
  }

  for (const [query, path, anchor] of [
    ['有哪些关于闭包的文章？', '/posts/js_core/', 'heading-3'], ['闭包有哪些相关文章？', '/posts/js_core/', 'heading-3'],
    ['RAG 有哪些相关文章？', ragPath, 'heading-0'], ['RAG 文章有哪些？', ragPath, 'heading-0'],
  ]) {
    const { first } = await ask(query, 0)
    assert.equal(first?.path + '#' + first?.anchor, path + '#' + anchor, query)
    const mixed = await ask(query + '顺便讲原理', 1)
    assert.equal(mixed.first?.anchor, anchor, query)
    assert.ok(mixed.system.includes(first.excerpt.split('\n')[0]) && mixed.system.includes('讲清原理'))
  }

  const shared = await ask('两个点赞按钮的数字会一起变', 1)
  assert.match(shared.system, /两个点赞按钮都读写同一个 count/)
  assert.equal(shared.first.activity.anchor, 'heading-9')
  assert.equal(shared.verification.id, 'counter')
  assert.equal((await ask('点一次两边都涨', 1)).verification.id, 'counter')
  const wrong = await ask('给阿橘点，只有芝麻涨', 1)
  assert.match(wrong.system, /把 current 换成芝麻/)
  assert.equal(wrong.first.activity, undefined)
  assert.equal(wrong.verification.id, 'album')
  const ambiguous = await ask('我给一只猫点赞，为什么另一只猫也变了？', 0)
  assert.match(ambiguous.text, /两个都加一，还是只加到了另一只/)
  assert.ok(!ambiguous.first && !ambiguous.verification)
  const terse = await ask('另一只也变了', 0)
  assert.match(terse.text, /两个都加一，还是只加到了另一只/)
  assert.ok(!terse.verification)
  assert.equal((await ask('两个都加一', 1, terse.refs)).verification.id, 'counter')
  assert.equal((await ask('只加到了另一只', 1, terse.refs)).verification.id, 'album')
  assert.equal((await ask('两个都加一', 1, ambiguous.refs)).first?.anchor, 'heading-3')
  assert.equal((await ask('只加到了另一只', 1, ambiguous.refs)).first?.anchor, 'heading-23')
  const timeout = await ask('用户点了停止，为什么日志里还是工具超时？', 1)
  assert.equal(timeout.first.anchor, 'agent-cancel')
  assert.match(timeout.system, /TOOL_TIMEOUT.*cancelled/)
  assert.match(timeout.system, /abort.*clearTimeout.*TOOL_TIMEOUT.*不能证明/)
  assert.equal(timeout.verification.id, 'timeout')
  const project = await ask('想试试面试教练断线后怎么恢复', 0)
  assert.ok(project.text.includes('/projects/#project-interview-coach') && project.text.includes('模拟刷新'))
  for (const text of ['为什么我的蓝牙耳机总是断线？', '只加到了另一只']) assert.ok(!(await ask(text, 1)).first, text)
  for (const [text, anchor] of [['RAG 是什么？', 'heading-0'], ['为什么入库和检索要用同一个 embedding 模型？', 'rag-encode']]) {
    assert.equal(retrieve(knowledge, text)[0]?.anchor, anchor, text)
    const { first, system } = await ask(text, 1)
    assert.equal(first?.anchor, anchor, text)
    assert.match(system, anchor === 'heading-0' ? /先查资料再回答/ : /同一套坐标/)
  }

  for (const question of ['没学过，RAG 啥意思', '能用大白话说说 RAG 是啥吗']) {
    const result = await ask(question, 1)
    const [directory] = findArticles(knowledge, question)
    assert.equal(directory?.path, ragPath)
    assert.equal(directory.anchor, 'heading-0')
    assert.equal(result.first?.path, ragPath)
    assert.equal(result.first.anchor, 'heading-0')
    assert.match(result.system, /先查资料再回答/)
  }
  const models = await ask('文档跟提问可以各用一个向量模型吗', 1)
  assert.equal(models.first?.anchor, 'rag-encode')
  assert.match(models.system, /同一套坐标/)
  const compare = await ask('你自己找文章，跟你教的 RAG 是同一套吗？', 0)
  assert.equal(compare.comparison?.groups.length, 2)
  assert.match(compare.text, /BM25.*余弦距离/s)
  const simulate = await ask('哪儿能玩一下模拟面试时断流的例子', 0)
  assert.equal(simulate.recovery.target, 'coach')
  assert.match(simulate.text, /project-interview-coach/)
  const sdk = await ask('我只想看 SDK 教程里面试断流后恢复会话的代码', 0)
  assert.equal(sdk.first.anchor, 'sdk-load')
  assert.match(sdk.first.heading, /loadSession/)
  assert.match(sdk.first.excerpt, /ownerId 和 sessionId.*position/)
  assert.equal((await ask('模拟面试断线了', 0)).recovery.target, 'choose')
  const plain = await ask('只要文字，模拟面试断线后为什么还能恢复？', 0)
  assert.match(plain.text, /提交前/)
  assert.ok(!plain.first && !plain.recovery)

  const nodes = knowledge.articles.find(a => a.path === ragPath).sections.filter(s => s.target)
  assert.equal(nodes.length, 23)
  for (const path of paths) for (const node of path.nodes) {
    const { first } = await ask('打开 RAG 教程的' + node.label, 0)
    assert.equal(first?.path, ragPath)
    assert.equal(first.anchor, 'rag-' + node.id)
    const view = decodeView('#' + first.anchor)
    const target = nodes.find(s => s.anchor === first.anchor).target
    assert.deepEqual(target, { node: view.node, view: view.path, step: view.step, revision })
    assert.equal(target.view, path.id)
    assert.equal(target.step, node.initial)
    assert.ok(!resolveSources(knowledge, [{ ...first, version: 'old' }])[0])
  }
  console.log('Discovery verified: 4 lists without generation, 4 mixed explanations, both like branches, project, cancellation and', nodes.length, 'RAG destinations')
}
