import test from 'node:test'
import assert from 'node:assert/strict'
import type { ArticleSelection, Knowledge, PortfolioMessage } from '../../shared/ai/contracts.js'
import { createApp } from '../src/app.js'
import { readConfig } from '../src/config.js'
import { inlineReading } from '../src/inlineReading.js'
import { staticKnowledgeStore } from '../src/knowledge.js'
import { createLiveService } from '../src/llm.js'
import { chunk, readReply, sse } from './chatTest.js'

const path = '/posts/example/'
const version = 'current'
const text = '🍊要核对适用条件。'
const source = 'function createCounter() {\n  let count = 0\n  return () => ++count\n}'
const article: Knowledge['articles'][number] = {
  path, title: '原文', category: '示例', description: '演示',
  sections: [{ anchor: 'intro', heading: '两条规定', text }, { anchor: 'example', heading: '计数', text: source }],
  blocks: [
    { id: 'p1-0000000001', anchor: 'intro', text },
    { id: 'p2-0000000001', anchor: 'intro', text },
    { id: 'c3-0000000001', anchor: 'example', text: source },
    { id: 'c4-0000000001', anchor: 'example', text: Array(30).fill('其他代码').join('\n') },
  ],
}
const paragraph = { kind: 'paragraph', path, version, anchor: 'intro', block: 'p2-0000000001', start: 2, end: 5 } as const
const code = { kind: 'code', path, version, anchor: 'example', block: 'c3-0000000001', start: 2, end: 2 } as const
const user = (question: string): PortfolioMessage => ({ role: 'user', id: question, parts: [{ type: 'text', text: question }] })

function setup() {
  const context = { knowledge: staticKnowledgeStore({ version, articles: [article] }),
    profile: { name: 'Jay', intro: '', skills: [], experience: [], education: [], projects: [], links: [] } }
  const config = readConfig({ BAILIAN_API_KEY: 'fixture', AI_USAGE_DB: ':memory:' })
  const requests: string[] = []
  const app = createApp(context, config, createLiveService(context, config, async (_, init) => {
    requests.push(String(init?.body))
    return sse(chunk({ content: '核对原文' }), chunk({}, 'stop'))
  }))
  return { app, requests }
}

test('article selection binds the exact occurrence, handles UTF-16, and uses the original code line', async () => {
  const { app, requests } = setup()
  const section = inlineReading(article, version, paragraph, '这里呢？')
  assert.equal(section?.sources[0]?.excerpt, '要核对')
  assert.equal(section?.sources[0]?.position?.block, paragraph.block)
  const reply = await readReply(app, [user('前一个问题'), user('为什么不归零？')], '/api/chat', { selection: code })
  const card = reply.parts.find(part => part.type === 'tool-recommendArticles')
  assert.ok(card?.state === 'output-available')
  assert.equal(card.output.articles[0]?.excerpt, '  let count = 0')
  assert.deepEqual(card.output.articles[0]?.position, { block: code.block, start: 2, end: 2 })
  assert.ok(card.output.articles[1]?.excerpt.includes('return () => ++count'))
  assert.equal(requests.length, 1)
  assert.match(requests[0]!, /前一个问题/)
  assert.ok(requests[0]!.includes('  let count = 0'))
  assert.doesNotMatch(requests[0]!, /其他代码|"tools":/)
})

test('invalid selection, foreign block, stale version, extra client text and ambiguous ids fail before generation', async () => {
  const { app, requests } = setup()
  for (const selection of [
    { ...code, start: 0 }, { ...code, start: 3, end: 2 }, { ...code, end: 5 }, { ...code, start: 1.5 },
    { ...code, block: 'c4-0000000001', end: 22 }, { ...code, block: paragraph.block }, { ...code, anchor: 'intro' },
    { ...code, version: 'old' }, { ...code, path: '/posts/other/' }, { ...code, excerpt: 'FORGED' },
    { ...paragraph, start: 1 }, { ...paragraph, end: 1000 }, { ...paragraph, end: 2 }, { ...paragraph, block: 'p1-0000000002' },
    { kind: 'activity', path, version, anchor: 'intro', id: 'likes' },
  ]) {
    const response = await app.request('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ selection, messages: [user('查看这里')] }) })
    assert.ok([400, 409].includes(response.status), JSON.stringify(selection))
    assert.doesNotMatch(await response.text(), /let count|适用条件/)
  }
  assert.equal(requests.length, 0)
  const blocks = article.blocks!
  assert.equal(inlineReading({ ...article, blocks: [...blocks, ...blocks] }, version, code, '这里'), undefined)
})

test('inline context is bounded even for long chapters and respects the selected section', () => {
  const blocks = Array.from({ length: 10 }, (_, i) => ({ anchor: 'intro', id: 'p' + (i + 1) + '-0000000001',
    quote: i + 1, text: '点击按钮'.repeat(290) }))
  const long = { ...article, blocks: [...blocks, { id: 'p11-0000000001', anchor: 'example', text: '点击按钮'.repeat(250) }] }
  const selected: ArticleSelection = { ...paragraph, anchor: 'example', block: 'p11-0000000001', start: 0, end: 800 }
  const evidence = inlineReading(long, version, selected, '点击按钮')!.sources
  assert.equal(evidence[0]?.excerpt.length, 800)
  assert.ok(evidence.length > 1 && evidence.length <= 5)
  assert.ok(evidence.reduce((sum, s) => sum + s.excerpt.length, 0) <= 3000)
  assert.equal(inlineReading(long, version, { ...selected, end: 801 }, '点击按钮'), undefined)
  const whole = inlineReading(article, version, { kind: 'section', anchor: 'intro', version, path }, '计数')
  assert.equal(whole?.sources[0]?.anchor, 'intro')
})
