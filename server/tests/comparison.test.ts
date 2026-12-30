import assert from 'node:assert/strict'
import test from 'node:test'
import { compareCard, type Knowledge, type PortfolioMessage } from '../../shared/ai/contracts.js'
import { createApp } from '../src/app.js'
import { compareEvidence, checkSampling } from '../src/comparison.js'
import { readConfig } from '../src/config.js'
import { articleSource, staticKnowledgeStore, versionedSource } from '../src/knowledge.js'
import { createLiveService } from '../src/llm.js'
import { sectionSearch } from '../src/retrieval.js'
import { supplement, type Review } from '../src/supplement.js'
import { readReply } from './chatTest.js'

const version = 'public-1'
const question = '大促期间，普通商城页面和客服工作台的错误上报采样率都是 10% 吗？'
const policy = '生产环境默认采样 10%。 大促期间（以运营日历为准）调整为 100%。'
const exception = '客服工作台的错误上报采样率不适用大促 100% 规则，固定为 10%。'
const article = { path: '/posts/ai/full-context-or-retrieval/', title: '采样规定', category: '测试', description: '',
  sections: [{ anchor: 'heading-0', heading: '两项规定', text: policy + '\n' + exception },
    { anchor: 'heading-4', heading: '条文复核', text: '把“大促期间”连到“调整为 100%”。' }] }
const snapshot = { version, articles: [article] }
const message = (text: string): PortfolioMessage => ({ id: 'test', role: 'user', parts: [{ type: 'text', text }] })

test('同节的两段独立计分，两个 10% 是结论支持失败，不能靠增加召回来修复', () => {
  const reply = compareEvidence(snapshot, question)!
  assert.equal(reply.check, 'unsupported')
  assert.match(reply.text, /两个 10% 的结论缺少原文支持/)
  const [a, b] = compareCard.parse(reply.comparison).groups
  assert.notEqual(a.selected, b.selected)
  assert.equal(a.choices[0]?.quote, policy)
  assert.equal(b.choices[0]?.quote, exception)
  assert.equal(checkSampling([policy, exception], [100, 10]), 'supported')
  assert.equal(checkSampling([policy, undefined], [100, 10]), 'missing')
  const partial = compareEvidence(snapshot, question, { version, picks: [null, b.selected] })!
  assert.match(partial.text, /普通商城.*已移除/)
  assert.match(partial.text, /客服工作台.*固定为 10%【1】/)
  assert.doesNotMatch(partial.text, /100%|【2】|两个 10%/)
  assert.equal(partial.references?.length, 1)
  assert.equal(compareEvidence(snapshot, question, undefined, Buffer.byteLength(policy))?.comparison?.groups[1].selected, null)
  const tight = compareEvidence(snapshot, question, undefined, Buffer.byteLength(exception + article.sections[1]!.text))
  assert.equal(tight?.comparison?.groups[0].selected, a.choices[1]?.id)
  assert.equal(tight?.comparison?.groups[1].selected, b.selected)
  const missing = compareEvidence({ version, articles: [{ ...article, sections: [{ anchor: 'heading-0', heading: '大促', text: policy }] }] }, question)
  assert.match(missing!.text, /客服工作台.*缺少/)
  assert.doesNotMatch(missing!.text, /固定为/)
})

test('导航仍按文章去重，对照保留同一文章内两处命中', () => {
  const sample = { version, articles: [{ ...article, sections: [
    { heading: '前言', anchor: 'intro', text: '简介。' },
    { heading: '缓存验证', anchor: 'a', text: '缓存验证 ETag A。' },
    { heading: '缓存验证', anchor: 'b', text: '缓存验证 ETag B。' },
  ] }, ...Array.from({ length: 12 }, (_, i) => ({ ...article, path: '/posts/item-' + i + '/' }))] }
  assert.equal(sectionSearch(sample, '缓存验证 ETag').length, 1)
  assert.deepEqual(sectionSearch(sample, '缓存验证 ETag', undefined, undefined, 'passage').map(x => x.anchor), ['a', 'b'])
})

const pointer = { path: '/posts/example/', title: '客服工作台首屏要求', category: '测试', description: '',
  sections: [{ anchor: 'rule', heading: '首屏要求', text: '客服工作台首屏要求遵循《前端工程规范》3.3 的数据大屏例外。' }] }
const target = { ...pointer, title: '前端工程规范', path: '/posts/rules/',
  sections: [{ anchor: 'rule33', heading: '3.3 数据大屏例外', text: '数据大屏首屏不得超过 4.0 秒。' }] }
const data = { version, articles: [pointer, target] }
const first = versionedSource(data, articleSource(pointer))
const second = versionedSource(data, articleSource(target))
const query = '客服工作台首屏要求是多少？'
const prices = readConfig({ AI_ENABLED: 'false' })
const signal = new AbortController().signal
const lookup: Review = async () => ({ action: 'lookup', input: 98, output: 2 })
function run(knowledge: Knowledge = data, review: Review = lookup) {
  return supplement(knowledge, query, [first], { signal, prices, review })
}

test('交叉引用严格按原文的文档、章节和例外条件补查，不能用同号或其他章节替代', async () => {
  const result = await run(data, async (prompt, s) => {
    assert.match(prompt, /3.3 的数据大屏例外/)
    assert.doesNotMatch(prompt, /4.0 秒/)
    return { ...await lookup(prompt, s), action: 'lookup lookup' }
  })
  assert.deepEqual(result.sources, [first, second])
  assert.equal(result.trace.tools, 1)
  assert.equal(result.trace.remaining.reads, 0)
  assert.equal(result.trace.read[0]?.chunkId, first.chunkId)
  assert.equal(result.trace.result?.chunkId, second.chunkId)
  assert.equal(result.trace.microCny, 212)
  assert.match(result.text, /4.0 秒/)
  for (const articles of [[pointer], [pointer, { ...target, title: '其他规范' }],
    [pointer, { ...target, sections: [{ ...target.sections[0]!, text: '数据大屏素材容量为 100 MB。' }] }],
    [pointer, { ...target, sections: [{ ...target.sections[0]!, heading: '3.3 手机端例外' }] }]]) {
    const absent = await run({ version, articles })
    assert.equal(absent.trace.reason, 'empty')
    assert.match(absent.text, /尚未核实.*3.3/)
    assert.doesNotMatch(absent.text, /4.0 秒/)
    assert.equal(absent.sources.length, 1)
  }
  const duplicate = await run({ version, articles: [pointer, { ...target, sections: [{ ...target.sections[0]!, text: first.excerpt }] }] })
  assert.equal(duplicate.trace.reason, 'duplicate')
  assert.equal(duplicate.sources.length, 1)
})

test('已有依据不请求，拒绝新增条件、歧义、重复调用和不足预算', async () => {
  let calls = 0
  const review: Review = (...args) => { calls++; return lookup(...args) }
  const options = { signal, prices, review }
  assert.equal((await supplement(data, query, [first, second], options)).trace.reason, 'complete')
  assert.equal((await supplement(data, query, [first], { ...options, microCny: 1 })).trace.reason, 'quota')
  assert.equal((await supplement(data, query, [{ ...first, chunkId: 'bogus' }], options)).trace.reason, 'invalid')
  assert.equal(calls, 0)
  for (const action of ['lookup 14 42', 'lookup https://bad.invalid', 'clarify', 'stop']) {
    const result = await run(data, async () => ({ action, input: 100, output: 4 }))
    assert.equal(result.trace.reason, action.startsWith('lookup') ? 'invalid' : action)
    assert.equal(result.trace.tools, 0)
    assert.deepEqual(result.sources, [first])
  }
  assert.equal((await run({ version, articles: [pointer, target, target] })).trace.reason, 'clarify')
  assert.equal((await run(data, async () => ({ action: 'lookup', input: 5000, output: 3 }))).trace.reason, 'quota')
})

test('取消和超时会结束等待，迟到的决定不能运行工具或修改已交付结果', async () => {
  for (const reason of ['cancelled', 'timeout'] as const) {
    const controller = new AbortController()
    let finish!: (decision: Awaited<ReturnType<Review>>) => void
    const pending = new Promise<Awaited<ReturnType<Review>>>(resolve => { finish = resolve })
    let tools = 0
    const options = { signal: controller.signal, prices, review: () => pending, beforeRead: () => tools++,
      milliseconds: reason === 'timeout' ? 8 : 500 }
    const answer = supplement(data, query, [first], options)
    const timer = setTimeout(() => controller.abort(), reason === 'timeout' ? 500 : 1)
    const result = await answer
    clearTimeout(timer)
    assert.equal(result.trace.reason, reason)
    finish(await lookup('', signal))
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(tools, 0)
    assert.deepEqual(result.sources, [first])
  }
  const stopped = await supplement(data, query, [first], { prices, review: lookup, signal: AbortSignal.abort() })
  assert.equal(stopped.trace.calls, 0)
})

function setup(knowledge: Knowledge, enable = false) {
  const context = { knowledge: staticKnowledgeStore(knowledge),
    profile: { name: 'Jay', intro: '', skills: [], experience: [], education: [], projects: [], links: [] } }
  const config = readConfig({ AI_CROSS_REFERENCE: String(enable), AI_USAGE_DB: ':memory:', BAILIAN_API_KEY: 'test' })
  const requests: string[] = []
  const app = createApp(context, config, createLiveService(context, config, async (_, init) => {
    requests.push(String(init?.body))
    return Response.json({ id: 'gap', object: 'chat.completion', created: 1, model: 'test',
      choices: [{ index: 0, message: { role: 'assistant', content: 'lookup' }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 125, completion_tokens: 1 } })
  }))
  return { requests, app }
}

test('接口重选只能提交本轮分组内的公开标识，越权替换、旧版本和伪造引文都不采纳', async () => {
  const { app, requests } = setup(snapshot, true)
  const messages = [message(question)]
  const initial = await readReply(app, messages)
  const [a, b] = compareCard.parse(initial.metadata?.comparison).groups
  const other = a.choices[1]!.id
  const next = await readReply(app, messages, '/api/chat', { reselect: { version, picks: [other, null] } })
  assert.equal(next.metadata?.comparison?.groups[0].selected, other)
  assert.equal(next.metadata?.references?.[0]?.anchor, 'heading-4')
  for (const reselect of [{ version, picks: [b.selected, null] }, { version: 'old', picks: [a.selected, null] }]) {
    const refused = await readReply(app, messages, '/api/chat', { reselect })
    assert.match(JSON.stringify(refused.parts), /已失效/)
    assert.equal(refused.metadata?.comparison, undefined)
  }
  const invalid = await app.request('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, reselect: { version, picks: [other, null], quote: '新条件' } }) })
  assert.equal(invalid.status, 400)
  assert.equal(requests.length, 0)
})

test('接口只有打开试验开关才向模型发出一次受限决策，关闭时保留缺口', async () => {
  for (const enable of [false, true]) {
    const { app, requests } = setup(data, enable)
    const reply = await readReply(app, [message(query)], '/api/chat', { trace: true })
    assert.equal(requests.length, Number(enable))
    assert.equal(reply.metadata?.references?.length, enable ? 2 : 1)
    assert.match(JSON.stringify(reply.parts), enable ? /4.0 秒/ : /尚未核实/)
    if (enable) assert.doesNotMatch(requests[0]!, /4.0 秒|https:|recommendArticles/)
  }
})
