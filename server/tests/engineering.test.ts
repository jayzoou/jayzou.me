import assert from 'node:assert/strict'
import test from 'node:test'
import { decisionCard, type Knowledge, type PortfolioMessage } from '../../shared/ai/contracts.js'
import { createApp } from '../src/app.js'
import { readConfig } from '../src/config.js'
import { crossRecords } from '../src/crossDecisions.js'
import { engineeringReply } from '../src/engineering.js'
import { staticKnowledgeStore } from '../src/knowledge.js'
import { createLiveService } from '../src/llm.js'
import { readReply } from './chatTest.js'

const version = 'engineering-v1'
const snapshot: Knowledge = {
  version, articles: [{
    title: '测试用公开记录', path: '/posts/ai/aju-article-lookup/', category: 'AI', description: '',
    sections: [{ anchor: 'heading-2', heading: '请求计数', text: '核对章节。' },
      { anchor: 'heading-3', heading: '排序', text: '排查排名。' }],
    decisions: [
      { id: 'order', kind: '历史实验', title: '语序', answer: '原问法发出一次请求。', limit: '本机替身。',
        evidence: [{ anchor: 'heading-2', label: '复核', quote: '核对章节。' }] },
      { id: 'ranking', kind: '历史实验', title: '排名', answer: '写入了测试词。', limit: '本机测试。',
        evidence: [{ anchor: 'heading-3', label: '原始问题', quote: '排查排名。' }] },
    ],
  }],
}
const question = '为什么改语序识别？'
const user: PortfolioMessage = { role: 'user', id: 'u', parts: [{ type: 'text', text: question }] }
const original = { id: 'order', version } as const

function setup(enabled = true, knowledge = snapshot, cross = false) {
  const context = { knowledge: staticKnowledgeStore(knowledge),
    profile: { name: 'Jay', intro: '', skills: [], experience: [], education: [], projects: [], links: [] } }
  const config = readConfig({ AI_ENABLED: String(enabled), AI_CROSS_REFERENCE: String(cross), BAILIAN_API_KEY: 'fixture', AI_USAGE_DB: ':memory:' })
  const calls: string[] = []
  const app = createApp(context, config, createLiveService(context, config, async url => {
    calls.push(String(url))
    throw Error('Unexpected provider request')
  }))
  return { app, calls }
}

const supplement = '既然补查能找到更多依据，为什么默认关闭？'
function studySnapshot() {
  const result = structuredClone(snapshot)
  result.articles[0]!.decisions!.push(...structuredClone(crossRecords))
  return result
}

test('补查的收益、决策对照和代码默认值分别取证，运行时开关不改变历史结果', async () => {
  for (const enabled of [false, true]) {
    const { app, calls } = setup(enabled, studySnapshot(), enabled)
    let previousDecision
    for (const [text, id, first, pattern] of [
      [supplement, 'crossDefault', '当前默认值', /默认关闭.*固定比较.*Qwen3\.5.*4 题.*Qwen2\.5.*5 秒.*7 次全部超时/s],
      ['当时多答对几题？', 'crossResults', '答全题数', /多答全 4 题.*10 题.*1、3、7.*5 题.*0 题.*3 题/s],
      ['模型判断比固定查找好在哪里？', 'crossReplay', '替身回放', /没观察到.*始终查找.*7 次决策.*新增原文、查找次数和停止原因逐题相同/s],
      ['现在默认开了吗？', 'crossDefault', '当前默认值', /AI_CROSS_REFERENCE.*无法据此确认线上开关/s],
    ] as const) {
      const reply = await readReply(app, [{ ...user, parts: [{ type: 'text', text }] }], '/api/chat', { previousDecision })
      assert.equal(reply.metadata?.direct, true)
      const card = decisionCard.parse(reply.metadata.decision)
      assert.equal(card.path, '/projects/')
      assert.equal(card.id, id)
      assert.equal(card.kind, id === 'crossDefault' ? '本站实现' : '历史实验')
      assert.equal(card.evidence[0]?.label, first)
      assert.match(JSON.stringify(reply.parts), pattern)
      previousDecision = { id: card.id, version }
    }
    assert.deepEqual(calls, [])
  }
})

test('缺少公开记录、引文或版本冲突时不从内置摘要推断结论', () => {
  const knowledge = studySnapshot()
  const current = knowledge.articles[0]!.decisions!.find(d => d.id === 'crossDefault')!
  current.evidence.find(e => e.label === '失败配置')!.quote = '已撤回'
  const conflict = studySnapshot()
  conflict.articles[0]!.decisions!.push(current)
  for (const incomplete of [snapshot, knowledge, conflict]) {
    const reply = engineeringReply(incomplete, supplement)
    assert.match(reply?.text ?? '', /缺少.*无法核实/)
    assert.equal(reply?.card, undefined)
    const order = engineeringReply(incomplete, question)
    assert.ok(!order?.card?.alternatives.some(option => option.id === 'crossDefault'))
    assert.match(engineeringReply(incomplete, question, { correction: { id: 'crossDefault', version } })?.text ?? '', /无法核实/)
  }
  const previousDecision = { id: 'crossDefault', version: 'older' } as const
  const stale = engineeringReply(studySnapshot(), '当时多答对几题？', { previousDecision })
  assert.match(stale?.text ?? '', /版本已变化/)
  assert.equal(stale?.card, undefined)
})

test('普通问题和另外两次实验不沿用补查结论，费用和动机没有公开依据', () => {
  const knowledge = studySnapshot()
  const context = { previousDecision: { id: 'crossDefault', version } } as const
  for (const text of ['RAG 是什么？', '补查是什么意思？', 'JS 的默认参数怎么用？', '关于闭包的文章有哪些？', '现在默认导出怎么写？',
    '单工具超时和用户取消有什么区别？', '为什么改英语语序？', '换个话题，现在默认开了吗？']) {
    assert.equal(engineeringReply(knowledge, text, context), undefined, text)
  }
  for (const text of ['现在默认开了吗？', '当时多答对几题？']) {
    assert.equal(engineeringReply(knowledge, text, { previousDecision: original }), undefined)
  }
  assert.equal(engineeringReply(knowledge, question, context)?.card?.id, 'order')
  for (const text of ['补查线上省了多少钱？', 'Jay 关掉补查的真实动机呢？']) {
    const result = engineeringReply(knowledge, text, context)
    assert.match(result?.text ?? '', /没有披露|没有公开/)
    assert.equal(result?.card, undefined)
  }
})

test('public records work with generation on and off, switching uses only checked article evidence', async () => {
  for (const enabled of [true, false]) {
    const { app, calls } = setup(enabled)
    const first = await readReply(app, [user])
    assert.equal(first.metadata?.direct, true)
    const card = decisionCard.parse(first.metadata.decision)
    assert.equal(card.version, version)
    assert.equal(card.id, 'order')
    assert.deepEqual(card.alternatives.map(o => o.id), ['ranking'])
    const correction = { id: 'ranking', version }
    const second = await readReply(app, [user], '/api/chat', { correction })
    assert.equal(second.metadata?.decision?.id, 'ranking')
    assert.deepEqual(second.metadata?.decision?.evidence[0], card.alternatives[0]?.preview)
    assert.match(JSON.stringify(second.parts), /不能替原问题作证.*写入了测试词/)
    assert.deepEqual(calls, [])
  }
})

test('unpublished or outdated records fail closed, including follow-ups and fabricated client evidence', async () => {
  const { app, calls } = setup()
  for (const correction of [{ ...original, version: 'old' }, { id: 'tutorial', version }]) {
    const response = await readReply(app, [user], '/api/chat', { correction })
    assert.match(JSON.stringify(response.parts), /版本已变化|无法核实/)
    assert.equal(response.metadata?.decision, undefined)
  }
  const stale = engineeringReply(snapshot, '能核对依据吗？', { previousDecision: { ...original, version: 'old' } })
  assert.match(stale?.text ?? '', /版本已变化/)
  assert.match(engineeringReply({ version, articles: [] }, question)?.text ?? '', /无法核实/)
  for (const patch of [{ id: 'fake' }, { version: '' }, { path: '/private' }, { quote: '改写资料' }, { answer: '节省百万元' }]) {
    const response = await app.request('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [user], correction: { ...original, ...patch } }) })
    assert.equal(response.status, 400)
  }
  assert.deepEqual(calls, [])
})

test('no inference of private motives, cost or production volume, including on correction', () => {
  for (const query of ['Jay 私下的动机是什么？', '他的真实动机呢？', '那线上省了多少钱？', '线上有多少用户？']) {
    for (const context of [{ previousDecision: original }, { correction: original }]) {
      const result = engineeringReply(snapshot, query, context)
      assert.match(result?.text ?? '', /没有披露|没有公开/)
      assert.equal(result?.card, undefined)
    }
  }
})

test('keep concept explanations, article lookup, unrelated topics and plain text separate', () => {
  for (const query of ['RAG 是什么？', '有哪些 RAG 相关文章？', 'RAG 有哪些相关文章？', '英语语序怎么调整？', '为什么改英语语序？', 'Jay 的第二篇文章是什么？', '阿橘多发消息了吗？',
    '换个话题，闭包怎么实现？', '四个文件如何上传？', '打开 RAG 检索实验']) {
    assert.equal(engineeringReply(snapshot, query, { previousDecision: original }), undefined, query)
  }
  const result = engineeringReply(snapshot, question + '只要纯文字')
  assert.equal(result?.card, undefined)
  assert.match(result?.text ?? '', /一次请求/)
})
