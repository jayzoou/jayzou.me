import assert from 'node:assert/strict'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { createApp } from '../build/api/server/src/app.js'
import { readConfig } from '../build/api/server/src/config.js'
import { KnowledgeStore, loadKnowledgeIndex, loadProfile } from '../build/api/server/src/knowledge.js'
import { createLiveService } from '../build/api/server/src/llm.js'
import { grammarHelpPath, grammarHelpRequestSchema, grammarHelpResponseSchema } from '../build/api/shared/ai/contracts.js'
import { grammarExercises } from '../build/api/shared/ai/grammarTheaterHelp.js'
import samples from './lib/grammar-theater-samples.json' with { type: 'json' }

const { values } = parseArgs({ options: {
  live: { type: 'boolean' },
  episodes: { type: 'string' },
} })
const requested = values.episodes?.split(',').map(value => Number(value.trim()))
const episodes = new Set(samples.map(sample => sample.episode))
assert.deepEqual([...episodes], Array.from({ length: 22 }, (_, index) => index + 1), '样例应覆盖 E1–E22')
assert.deepEqual(new Set(samples.map(sample => sample.attempt.exercise)), new Set(Object.keys(grammarExercises)), '样例应覆盖所有点拨题目')
assert.ok(!requested || requested.every(episode => episodes.has(episode)), '--episodes 接受由逗号分隔的集数 1 至 22')
const selected = samples.filter(sample => !requested || requested.includes(sample.episode))

const liveConfig = values.live ? readConfig(process.env) : undefined
const fixtureConfig = readConfig({ BAILIAN_API_KEY: 'grammar-fixture', AI_USAGE_DB: ':memory:', AI_IP_RPM: '50', AI_DAILY_CNY: '10' })
const data = new URL('../build/api/server/data/', import.meta.url)
const knowledgePath = resolve(liveConfig?.KNOWLEDGE_FILE ?? fileURLToPath(new URL('knowledge.json', data)))
const knowledge = new KnowledgeStore(await loadKnowledgeIndex(knowledgePath, true), dirname(knowledgePath))
const profile = await loadProfile(resolve(liveConfig?.PROFILE_FILE ?? fileURLToPath(new URL('profile.json', data))))
const context = { knowledge, profile }
const appFor = (config, fetch) => createApp(context, config, createLiveService(context, config, fetch))
let outageCalls = 0
const unavailable = appFor(fixtureConfig, async () => {
  outageCalls++
  return new Response(null, { status: 503 })
})

let providerStatus
let providerReply
let modelInput
const live = liveConfig && appFor(liveConfig, async (url, init) => {
  const body = JSON.parse(String(init?.body))
  const userMessage = body.messages.findLast(message => message.role === 'user')
  modelInput = JSON.parse(userMessage.content)
  const response = await fetch(url, { ...init, redirect: 'error' })
  providerStatus = response.status
  if (response.ok) {
    const data = await response.clone().json().catch(() => undefined)
    const content = data?.choices?.[0]?.message?.content
    if (typeof content === 'string') providerReply = content.slice(0, 500)
  }
  return response
})

async function ask(app, attempt, timeout = fixtureConfig.LLM_TIMEOUT_MS) {
  const response = await app.request(grammarHelpPath, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(attempt),
    signal: AbortSignal.timeout(timeout + 5000),
  })
  assert.equal(response.status, 200, '点拨接口应返回 200')
  assert.equal(response.headers.get('cache-control'), 'no-store')
  return grammarHelpResponseSchema.parse(await response.json())
}

const normalize = text => text.toLowerCase().replace(/\s+/g, ' ').replaceAll('’', "'")
let fallbackPassed = 0
let livePassed = 0
for (const sample of selected) {
  const label = `E${sample.episode} ${sample.title}`
  const attempt = grammarHelpRequestSchema.parse(sample.attempt)
  const task = grammarExercises[attempt.exercise]
  const article = await knowledge.article(task.path)
  const sections = article?.sections.filter(section => task.anchors.includes(section.anchor)) ?? []
  try {
    assert.equal(sections.length, task.anchors.length, '找不到已发布题干或自查标准')
    const expected = { source: 'author', ...task.hint }
    const previousOutages = outageCalls
    assert.deepEqual(await ask(unavailable, attempt), expected, '上游 503 应回退到本题作者提示')
    assert.equal(outageCalls, previousOutages + 1, '应实际经过上游 503 再回退')
    let answered = false
    const invalidReply = appFor(fixtureConfig, async () => {
      answered = true
      return Response.json({
        id: 'grammar-fixture', object: 'chat.completion', created: 1, model: 'fixture',
        choices: [{
          index: 0, finish_reason: 'stop',
          message: { role: 'assistant', content: task.criteria.length === 1
            ? '先查一下？再写一遍。'
            : `${task.criteria[0]} | 先查一下？再写一遍。` },
        }],
      })
    })
    assert.deepEqual(await ask(invalidReply, attempt), expected, '多条提示应回退到本题作者提示')
    assert.ok(answered, '应实际收到无效模型回复再回退')
    assert.ok((expected.text.match(/[？?]/g) ?? []).length <= 1, '作者提示只能问一个问题')
    fallbackPassed++
    console.log(`PASS ${label} · 503 / 无效回复 → 本题作者提示`)
  } catch (error) {
    console.error(`FAIL ${label} · 回退检查 · ${error.name}`)
    process.exitCode = 1
  }
  if (!live) continue

  providerStatus = undefined
  providerReply = undefined
  modelInput = undefined
  try {
    const hint = await ask(live, attempt, liveConfig.LLM_TIMEOUT_MS)
    console.log(JSON.stringify({
      sample: label, answer: attempt.answer, reasoning: 'reasoning' in attempt ? attempt.reasoning : '见答案中的解释',
      source: task.path + '#' + task.anchors.at(-1), rubric: sections.map(section => section.heading),
      review: sample.review, providerStatus, hint, rejectedReply: hint.source === 'author' ? providerReply : undefined,
    }))
    assert.equal(hint.source, 'ai', '真实模型回退到了作者提示')
    assert.deepEqual(modelInput?.attempt, attempt, '模型输入应包含读者的完整作答和理由')
    assert.deepEqual(modelInput?.sections, sections.map(({ heading, text }) => ({
      heading, text: text.slice(0, 4000),
    })), '模型输入应包含本题的已发布题干和自查标准')
    assert.ok(task.criteria.includes(hint.criterion), '检查项超出本题范围')
    if (sample.expectedCriterion) assert.equal(hint.criterion, sample.expectedCriterion, '检查项与追问重点不符')
    assert.ok(hint.text.length <= 120, '点拨过长')
    const sentences = hint.text.split(/[。！？!?；;]+/).filter(part => part.trim())
    assert.equal(sentences.length, 1, '只能给一条提示或追问')
    assert.match(hint.text, /[。?？.]$/, '回复须完整')
    for (const fragment of sample.reveals ?? []) {
      assert.ok(!normalize(hint.text).includes(normalize(fragment)), `疑似直接给出答案片段 ${fragment}`)
    }
    livePassed++
  } catch (error) {
    console.error(`FAIL ${label} · 百炼 HTTP ${providerStatus ?? '未知'} · ${error instanceof assert.AssertionError ? error.message : error.name}`)
    process.exitCode = 1
  }
}
console.log(`本题回退 ${fallbackPassed}/${selected.length}`)
if (liveConfig) {
  console.log(`真实百炼 ${liveConfig.BAILIAN_MODEL} · 自动检查 ${livePassed}/${selected.length} · 知识快照 ${knowledge.version}`)
  console.log('请按每条的 review 核对理由与文章自查标准，并检查是否变相给出答案。')
}
