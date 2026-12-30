import assert from 'node:assert/strict'
import test from 'node:test'
import type { PortfolioMessage } from '../../shared/ai/contracts.js'
import { ragOverview, recoveryGoal } from '../../shared/ai/discovery.js'
import { createApp } from '../src/app.js'
import { readConfig } from '../src/config.js'
import { staticKnowledgeStore } from '../src/knowledge.js'
import { readReply } from './chatTest.js'

const version = 'demo-1'
const question = '模拟面试断线了'
const user = (text: string): PortfolioMessage => ({ role: 'user', id: text, parts: [{ type: 'text', text }] })
const redirectGoal = { version, target: 'coach' }
const setup = () => createApp({
  knowledge: staticKnowledgeStore({ version, articles: [] }),
  profile: { name: 'Jay', intro: '', skills: [], experience: [], education: [], projects: [], links: [] },
}, readConfig({ NODE_ENV: 'development', AI_USAGE_DB: ':memory:', AI_ENABLED: 'false' }))

test('定义问法保留具体限定，硬件问题和重做回滚不走面试恢复', () => {
  for (const q of ['RAG 的召回是什么？', 'RAG 和微调一样吗', '不要讲 RAG', '什么是 RAG 的重排'])
    assert.equal(ragOverview(q), false, q)
  for (const q of ['面试时蓝牙耳机断线了', 'SDK 重新生成时断流怎么回滚', '视频会议面试中断', 'SDK 的 token 怎么刷新'])
    assert.equal(recoveryGoal(q), undefined, q)
  assert.equal(recoveryGoal('面试中途断了'), 'choose')
  assert.equal(recoveryGoal('模拟面试聊到一半突然断了'), 'choose')
  assert.equal(recoveryGoal('面试断流，不想看教程，想动手试试'), 'coach')
  assert.equal(recoveryGoal('面试断流，不要模拟，我只看恢复代码'), 'code')
})

test('可以用短句承接原问题，跨话题不能误触发，缺少恢复原文不编链接', async () => {
  const app = setup()
  const open = await readReply(app, [user(question), user('模拟一次断线')])
  assert.match(JSON.stringify(open.parts), /project-interview-coach/)
  const unrelated = await readReply(app, [user('你好'), user('模拟一次断线')])
  assert.doesNotMatch(JSON.stringify(unrelated.parts), /project-interview-coach/)
  const missing = await readReply(app, [user(question)], '/api/chat', { redirectGoal: { version, target: 'code' } })
  assert.match(JSON.stringify(missing.parts), /缺少恢复会话的原文/)
  assert.ok(!missing.metadata?.recovery && !missing.metadata?.references)
})

test('改选只接受单个原问题、已登记目标和当前版本，拒绝代传路径或额外状态', async () => {
  const app = setup()
  for (const override of [
    { redirectGoal: { version, target: 'choose' } },
    { redirectGoal: { ...redirectGoal, url: '/other/' } },
    { messages: [user('什么是 RAG')] },
    { messages: [user('只要文字，' + question)] },
    { messages: [user('之前的问题'), user(question)] },
    { reselect: { version, picks: [null, null] } },
  ]) {
    const response = await app.request('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [user(question)], redirectGoal, ...override }) })
    assert.equal(response.status, 400)
  }
  const stale = await readReply(app, [user(question)], '/api/chat', { redirectGoal: { ...redirectGoal, version: 'old' } })
  assert.match(JSON.stringify(stale.parts), /版本已变化/)
  assert.doesNotMatch(JSON.stringify(stale.parts), /project-interview-coach/)
})
