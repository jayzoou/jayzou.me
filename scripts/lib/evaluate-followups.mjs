import assert from 'node:assert/strict'
import { createApp } from '../../server/src/app.ts'
import { readConfig } from '../../server/src/config.ts'
import { createLiveService } from '../../server/src/llm.ts'
import { chunk, readReply, sse } from '../../server/tests/chatTest.ts'
import { informalFollowups, restatements } from '../retrieval-cases.mjs'

// Exercise /api/chat and the actual provider request, with a local SSE replacement for generation.
export async function evaluateFollowups(knowledge, cases) {
  const context = { knowledge, profile: { name: 'Jay', intro: '', skills: [], experience: [], education: [], projects: [], links: [] } }
  const config = readConfig({ NODE_ENV: 'development', BAILIAN_API_KEY: 'fixture', AI_USAGE_DB: ':memory:' })
  const requests = []
  const app = createApp(context, config, createLiveService(context, config, async (_, init) => {
    requests.push(JSON.parse(init.body))
    return sse(chunk({ content: '收到' }), chunk({}, 'stop'))
  }))
  const user = (text, id) => ({ role: 'user', id: String(id), parts: [{ type: 'text', text }] })
  await checkInlineReading(knowledge, app, requests, user)
  const failures = []
  const stats = [...restatements, ...informalFollowups].map(question => ({ question, history: 0, section: 0, quote: 0, calls: 0 }))
  for (const [query, slug, allowed] of cases) {
    const first = await readReply(app, [user(query, 0)])
    const previousSources = first.metadata?.references
    const source = previousSources?.[0]
    assert.equal(source?.path, '/posts/' + slug + '/', query)
    assert.ok(source.chunkId && source.version === knowledge.version, query)
    const quote = allowed[source.anchor.slice(8)]
    assert.ok(quote && requests.length === 1 && requests[0].messages[0].content.includes(quote), query)
    requests.length = 0
    for (const row of stats) {
      // Each variation starts from the same first turn.
      const next = await readReply(app, [user(query, 0), user(row.question, 1)], '/api/chat', { previousSources })
      const ref = next.metadata?.references?.[0]
      const messages = requests[0]?.messages
      const input = messages?.find(m => m.role === 'user')?.content
      const history = input?.startsWith('{') && JSON.parse(input).previousQuestions?.includes(query)
      const section = ref?.path === source.path && ref.anchor === source.anchor
      const supported = messages?.find(m => m.role === 'system')?.content.includes(quote)
      const sameChunk = ref?.chunkId === source.chunkId && ref.version === source.version
      if (history) row.history++
      if (section) row.section++
      if (supported) row.quote++
      row.calls += requests.length
      if (!history || !section || !sameChunk || !supported || requests.length !== 1 || requests[0].tools) {
        failures.push([query, row.question, { history, section, sameChunk, supported, calls: requests.length }])
      }
      requests.length = 0
    }
  }
  console.log('Independent follow-ups per phrasing:', cases.length, stats.slice(0, restatements.length))
  console.log('Additional informal follow-ups per phrasing:', cases.length, stats.slice(restatements.length))
  if (process.argv.includes('--details')) for (const failure of failures) console.error(...failure)
  assert.equal(failures.length, 0, 'Lost follow-up evidence or extra calls: ' + JSON.stringify(failures[0]))
  // Changed conditions may need a different passage. A new subject must drop the old question.
  const question = '为什么两个点赞按钮的数字会一起变？'
  const first = await readReply(app, [user(question, 0)])
  const previousSources = first.metadata.references
  for (const [follow, path, anchor, keepQuestion] of [
    ['那关掉文章呢？', '/posts/js_core/', 'heading-12', true],
    ['改问 Promise，链里漏写 return 呢', '/posts/js_core/', 'heading-16', false],
    ['可以举个 Vue3 的 Proxy 拦截整个对象的例子吗？', '/posts/vue/', 'heading-2', false],
  ]) {
    requests.length = 0
    const reply = await readReply(app, [user(question, 0), user(follow, 1)], '/api/chat', { previousSources })
    assert.equal(requests.length, 1, follow)
    assert.equal(reply.metadata.references[0].path, path, follow)
    assert.equal(reply.metadata.references[0].anchor, anchor, follow)
    assert.equal(requests[0].messages.find(m => m.role === 'user').content.includes(question), keepQuestion, follow)
  }
}

// Exercise the published page, the actual provider payload and the reader's clickable positions together.
async function checkInlineReading(knowledge, app, requests, user) {
  const path = '/posts/ai/full-context-or-retrieval/'
  const article = await knowledge.article(path)
  const sentence = '如果只检查有没有找到两份文件、引用编号能不能点开，这次都会通过'
  const selected = article.blocks.find(b => b.text.includes(sentence))
  const start = selected.text.indexOf(sentence)
  const selection = { kind: 'paragraph', path, anchor: selected.anchor, block: selected.id,
    start, end: start + sentence.length, version: knowledge.version }
  const query = user('漏查了什么？', 0)
  for (const messages of [[query], [query, user('这里能再举例吗？', 1)]]) {
    const result = await readReply(app, messages, '/api/chat', { selection })
    const sources = result.parts.find(p => p.type === 'tool-recommendArticles').output.articles
    assert.equal(requests.length, 1)
    assert.equal(requests[0].tools, undefined)
    const input = requests.shift().messages
    const evidence = JSON.parse(input.find(m => m.role === 'system').content.split('\n').at(-1))
    assert.equal(evidence[0].excerpt, sentence)
    assert.ok(input.find(m => m.role === 'user').content.includes('漏查了什么？'))
    assert.equal(sources.length, evidence.length)
    for (const [i, source] of sources.entries()) {
      assert.equal(source.path, path)
      assert.equal(source.version, knowledge.version)
      const { block, start, end, through } = source.position
      const original = article.blocks.find(b => b.id === block)
      assert.equal(source.anchor, original.anchor)
      const range = through ? article.blocks.filter(b => b.quote === original.quote) : [original]
      assert.equal(range.at(-1).id, through ?? block)
      assert.equal(range.map(b => b.text).join('\n'), through ? source.excerpt : original.text)
      if (!through) assert.equal(original.text.slice(start, end), evidence[i].excerpt)
      assert.equal(source.excerpt, evidence[i].excerpt)
    }
    for (const phrase of ['生产环境默认采样 10%', '大促期间（以运营日历为准）调整为 100%', '客服工作台的错误上报采样率不适用大促 100% 规则，固定为 10%']) {
      assert.ok(sources.some(s => s.anchor === 'heading-0' && s.excerpt.includes(phrase)), phrase)
    }
  }
  const js = await knowledge.article('/posts/js_core/')
  const counters = js.blocks.filter(b => b.text.includes('function createCounter() {'))
  assert.equal(counters.length, 2)
  for (const counter of counters) {
    const code = { path: js.path, anchor: counter.anchor, version: knowledge.version, kind: 'code', block: counter.id, start: 2, end: 2 }
    await readReply(app, [user('为什么第二次点击不归零？', 0)], '/api/chat', { selection: code })
    const input = requests.shift().messages.find(m => m.role === 'system').content
    const [line, context] = JSON.parse(input.split('\n').at(-1))
    assert.equal(line.excerpt, '  let count = 0')
    assert.deepEqual(line.position, { block: counter.id, start: 2, end: 2 })
    assert.ok(context.excerpt.includes('return () => ++count'))
    assert.equal(context.position.block, counter.id)
  }
  console.log('Verified inline evidence for the sampling rules, follow-up and both createCounter blocks')
}
