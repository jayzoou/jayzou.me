import assert from 'node:assert/strict'
import test from 'node:test'
import { createApp } from '../src/app.js'
import { readConfig } from '../src/config.js'
import { createLiveService } from '../src/llm.js'
import { staticKnowledgeStore, versionedSource, articleSource } from '../src/knowledge.js'
import { type Knowledge } from '../../shared/ai/contracts.js'
import { traceSchema, traceReceipt } from '../../shared/ai/trace.js'
import { sse, chunk } from './chatTest.js'

const snapshot: Knowledge = { version: 'audit', articles: Array.from({ length: 5 }, (_, i) => ({
  path: '/posts/js/demo-' + i + '/', category: 'JS', title: i ? '闭包示例' + i : '闭包',
  description: '一组函数', catalog: { fields: [], work: false },
  sections: [{ anchor: 'heading-1', heading: '示例', text: '用闭包保留函数状态。' }],
})) }
const context = { knowledge: staticKnowledgeStore(snapshot),
  profile: { name: 'Jay', intro: '', skills: [], experience: [], education: [], projects: [], links: [] } }

async function trace(text: string, env: NodeJS.ProcessEnv = {}, tools = 0, failure = false) {
  const config = readConfig({ NODE_ENV: 'production', BAILIAN_API_KEY: 'private-key', AI_USAGE_DB: ':memory:', ...env })
  let calls = 0
  const requests: string[] = []
  const app = createApp(context, config, createLiveService(context, config, async (_, init) => {
    requests.push(String(init?.body))
    calls++
    if (failure) return new Response('private-error', { status: 403 })
    return calls <= tools ? sse(chunk({ tool_calls: [{ index: 0, id: 'opaque-' + calls, type: 'function',
      function: { name: 'recommendArticles', arguments: '{"query":"闭包 private-term"}' } }] }), chunk({}, 'tool_calls'))
      : sse(chunk({ content: '私有回答' }), chunk({}, 'stop'))
  }))
  const response = await app.request('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ trace: true, messages: [{ role: 'user', id: 'u', parts: [{ type: 'text', text }] }] }) })
  assert.equal(response.status, 200)
  const stream = await response.text()
  const reports = stream.split('\n').filter(s => s.includes('"type":"data-chatTrace"'))
  assert.doesNotMatch(reports.join(''), /私有回答|private-|opaque-|闭包|一组函数|prompt_tokens|test-key/)
  assert.ok(stream.indexOf('"stage":"end"') < stream.indexOf('"type":"finish"'))
  const receipt = traceReceipt.parse(JSON.parse(reports.pop()!.slice(6)).data)
  const events = reports.map(line => traceSchema.parse(JSON.parse(line.slice(6)).data))
  const toolEvents = stream.split('\n').filter(line => line.startsWith('data: {"type":"tool-')).length
  assert.deepEqual(receipt, { stage: 'end', reports: events.length, models: calls, toolEvents })
  assert.equal(events.filter(e => e.stage === 'model').length, calls)
  return { events, calls, stream, requests }
}

test('catalog order and actual recommendation locations agree with the returned cards, without generation', async () => {
  const { calls, events, stream } = await trace('有哪些关于闭包的文章？')
  assert.equal(calls, 0)
  assert.deepEqual(events[0], { stage: 'route', mode: 'direct' })
  const search = events.find(e => e.stage === 'search')
  assert.equal(search?.catalog?.matched, 5)
  assert.equal(search.catalog.candidates[0]?.titleMatch, 3)
  assert.equal(search.catalog.candidates[1]?.titleMatch, 2)
  assert.equal(search.catalog.candidates[3]?.rejected, 'limit')
  const expected = snapshot.articles.slice(0, 3).map(article => versionedSource(snapshot, articleSource(article)))
  assert.deepEqual(search.passages, expected.map(({ path, anchor, chunkId }) => ({ path, anchor, chunkId })))
  const card = stream.split('\n').find(line => line.includes('"type":"tool-output-available"'))!
  assert.deepEqual(JSON.parse(card.slice(6)).output.articles.map((s: {chunkId: string}) => s.chunkId), expected.map(s => s.chunkId))
})

test('one generation and two successive tool round trips count actual provider starts independently of tool messages', async () => {
  const single = await trace('闭包')
  assert.equal(single.calls, 1)
  const multi = await trace('查找前端资料', {}, 2)
  assert.equal(multi.calls, 3)
  assert.equal(multi.events.filter(e => e.stage === 'search' && e.method === 'tool').length, 2)
  const search = multi.events.find(e => e.stage === 'search' && e.method === 'tool')
  assert.equal(search?.stage, 'search')
  assert.ok(search.ranking?.candidates.some(c => c.rejected === 'limit'))
})

test('模型请求的初始资料与真实请求体逐片段一致，不把工具检索算入初始资料', async () => {
  const { events, requests } = await trace('闭包')
  const model = events.find(e => e.stage === 'model')
  const search = events.find(e => e.stage === 'search')
  assert.equal(search?.version, snapshot.version)
  assert.ok(search?.ranking?.candidates.length)
  assert.ok(model?.passages?.length)
  assert.deepEqual(model.passages, search.passages)
  for (const item of model.passages) {
    assert.ok(item.chunkId && requests[0]?.includes(item.chunkId))
    assert.ok(search.ranking.candidates.some(c => c.chunkId === item.chunkId && c.path === item.path))
  }
  const tool = await trace('查找前端资料', {}, 1)
  const hits = tool.events.filter(e => e.stage === 'search').find(e => e.method === 'tool')
  assert.ok(hits?.passages?.length)
  for (const event of tool.events) {
    if (event.stage === 'model') assert.deepEqual(event.passages, [])
  }
})

test('disabled service, denied reservation and a failed upstream call have distinct traces', async () => {
  for (const [env, reason, count] of [
    [{ AI_ENABLED: 'false' }, 'offline', 0], [{ AI_CHAT_DAILY_TOKENS: '0' }, 'quota', 0], [{}, 'provider', 1],
  ] as const) {
    const { events, calls } = await trace('闭包', env, 0, true)
    assert.equal(calls, count)
    assert.deepEqual(events.find(e => e.stage === 'fallback'), { stage: 'fallback', reason })
    assert.ok(!events.some(e => e.stage === 'route' && e.mode === 'direct'))
  }
})
