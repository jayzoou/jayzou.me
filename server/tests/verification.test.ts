import { compare, advance, initialComparison, reviewPath, reviewResponse } from '../../shared/ai/experimentReview.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { verifications } from '../../shared/ai/activities.js'
import { verificationSchema, type Knowledge, type PortfolioMessage } from '../../shared/ai/contracts.js'
import { probe } from '../../shared/ai/agentLab.js'
import { replay } from '../../shared/ai/ragLab.js'
import { createApp } from '../src/app.js'
import { readConfig } from '../src/config.js'
import { staticKnowledgeStore } from '../src/knowledge.js'
import { createLiveService } from '../src/llm.js'
import { verificationIntent } from '../src/verification.js'
import { chunk, readReply, sse } from './chatTest.js'

const version = 'current'
const question = (text: string): PortfolioMessage => ({ role: 'user', id: 'question', parts: [{ type: 'text', text }] })
const excerpt = '如果只检查有没有找到两份文件、引用编号能不能点开，这次都会通过'
const selection = { kind: 'paragraph', path: '/posts/ai/full-context-or-retrieval/', version,
  anchor: 'heading-1', block: 'p1-0000000001', start: 0, end: excerpt.length } as const
const sampling = {
  path: selection.path, title: '采样率', category: 'AI', description: '采样率',
  sections: [{ anchor: selection.anchor, heading: '大促', text: excerpt }],
  blocks: [{ id: selection.block, anchor: selection.anchor, text: excerpt + '。' }],
}
const lessons: Knowledge['articles'] = [verifications.library, verifications.timeout].map(target => ({
  path: target.path, title: target.title, category: '教程', description: '模拟',
  sections: [{ anchor: target.anchor, heading: target.title, text: target.id === 'timeout'
    ? '用户取消整项任务后，助手不用再问模型如何处理这次失败。R6 在 100 ms 时 abort。探针可能仍上报 TOOL_TIMEOUT，循环检查外层 signal 后以 cancelled 结束。'
    : target.instruction },
    ...('related' in target ? [{ anchor: target.related, heading: '单工具超时', text: '慢工具超时，就把取消信号发给工具。任务仍有效时，模型可以根据这次错误决定下一步。' }] : [])],
}))

lessons.push({ path: verifications.album.path, title: '简明 JavaScript', category: '教程', description: '点赞',
  sections: [verifications.counter, verifications.album].map(t => ({ anchor: t.anchor, heading: t.title, text: t.instruction })) })

function setup(enabled = true, articles: Knowledge['articles'] = [sampling, ...lessons], advice?: unknown) {
  const context = { knowledge: staticKnowledgeStore({ version, articles }),
    profile: { name: 'Jay', intro: '', skills: [], experience: [], education: [], projects: [], links: [] } }
  const config = readConfig({ AI_ENABLED: String(enabled), BAILIAN_API_KEY: 'fixture', AI_USAGE_DB: ':memory:' })
  const requests: string[] = []
  const app = createApp(context, config, createLiveService(context, config, async (_, init) => {
    requests.push(String(init?.body))
    if (advice) return Response.json({ id: 'review', object: 'chat.completion', created: 1, model: 'test',
      choices: [{ index: 0, message: { role: 'assistant', content: JSON.stringify(advice) }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 120, completion_tokens: 40, total_tokens: 160 } })
    return sse(chunk({ content: '核对原文。打开 Agent 超时实验。' }), chunk({}, 'stop'))
  }))
  return { app, requests }
}

test('a verified quote disambiguates the short question without another model call or a model-specified action', async () => {
  const { app, requests } = setup()
  const response = await readReply(app, [question('那还漏查了什么？')], '/api/chat', { selection })
  assert.deepEqual(response.metadata?.verification, { id: 'library', revision: 2, version })
  assert.equal(response.metadata?.direct, undefined)
  assert.equal(requests.length, 1)
  assert.ok(requests[0]?.includes(excerpt))
  const other = await readReply(app, [question('采样率是什么意思？')], '/api/chat', { selection })
  assert.equal(other.metadata?.verification, undefined)
  assert.equal(other.metadata?.references?.[0]?.path, sampling.path)
  const missing = await readReply(setup(false, [sampling]).app, [question('漏查了什么？')], '/api/chat', { selection })
  assert.equal(missing.metadata?.verification, undefined)
  assert.equal(missing.metadata?.references?.[0]?.path, sampling.path)
})

test('direct requests skip generation, explanatory questions keep their original evidence when generation is disabled', async () => {
  const { app, requests } = setup()
  for (const [text, target] of [['打开图书馆引用实验', verifications.library], ['请打开 Agent 超时与取消实验', verifications.timeout]] as const) {
    const response = await readReply(app, [question(text)])
    assert.equal(response.metadata?.direct, true)
    assert.deepEqual(response.metadata?.verification, { id: target.id, revision: target.revision, version })
    assert.equal(response.metadata?.references?.[0]?.anchor, target.anchor)
  }
  assert.equal(requests.length, 0)
  const offline = setup(false)
  const reply = await readReply(offline.app, [question('工具超时和用户取消有什么区别？')])
  assert.equal(reply.metadata?.verification?.id, 'timeout')
  assert.equal(reply.metadata?.direct, true)
  assert.ok(reply.metadata?.comparison?.groups.every(group => group.selected))
  assert.deepEqual(reply.metadata?.references?.map(s => s.anchor), ['agent-cancel', 'heading-3'])
  const local = await readReply(offline.app, [question('漏查了什么？')], '/api/chat', { selection })
  assert.equal(local.metadata?.verification?.id, 'library')
  assert.equal(local.metadata?.references?.[0]?.path, selection.path)
  assert.equal(offline.requests.length, 0)
})

test('actions require a specific exercise and cannot carry URLs or parameters', () => {
  for (const text of ['打开引用', '漏查了什么？', '怎么写一个 Agent？', '什么是 RAG？', '打开 RAG 检索实验', '不要实验，为什么引用会错位？',
    '工具超时后能继续吗？只要文字', '打开图书馆借书证', 'JS 引用类型怎么验证？', '为什么订单编号能打开？'])
    assert.equal(verificationIntent(text), undefined, text)
  assert.equal(verificationIntent('编号能打开，为什么还要核对原文？')?.target.id, 'library')
  assert.equal(verificationIntent('工具超时后还能继续吗？')?.target.id, 'timeout')
  for (const extra of [{ url: 'https://example.org/' }, { params: { k: 1 } }, { revision: 0 }])
    assert.equal(verificationSchema.safeParse({ id: 'library', version, revision: 1, ...extra }).success, false)
})

test('the library keeps both candidates and the answer fixed while [1] changes day', () => {
  const first = replay({ ...verifications.library.fixed, ...verifications.library.initial, zero: false })
  const second = replay({ ...verifications.library.fixed, ...verifications.library.initial, zero: true })
  assert.equal(first.answer, '周日 17:00 闭馆 [1]')
  assert.equal(second.answer, first.answer)
  assert.deepEqual(first.hits.map(h => h.content), ['周日 9:00–17:00', '周六 9:00–19:00'])
  assert.deepEqual(second.hits.map(h => h.content), first.hits.map(h => h.content))
  assert.deepEqual([first.cited?.content, first.covered, first.supported], ['周日 9:00–17:00', true, true])
  assert.deepEqual([second.cited?.content, second.covered, second.supported], ['周六 9:00–19:00', true, false])
})

test('the local probe distinguishes a tool timeout from cancellation of the whole task', () => {
  assert.deepEqual(probe({ ...verifications.timeout.fixed, cancel: false }),
    { elapsed: 300, result: 'TOOL_TIMEOUT', canContinue: true, waitOnly: 2000 })
  assert.deepEqual(probe({ ...verifications.timeout.fixed, cancel: true }),
    { elapsed: 100, result: 'cancelled', canContinue: false, waitOnly: 2000 })
})

const library = {
  version, revision: verifications.library.revision, originalQuestion: '打开图书馆引用实验', question: '为什么没了？',
  comparison: { id: 'library', before: { k: 2, zero: true, omit: false }, current: { k: 1, zero: true, omit: false } },
}
function post(app: ReturnType<typeof createApp>, input: unknown, key?: string) {
  return app.request(reviewPath, { method: 'POST', body: JSON.stringify(input),
    headers: { 'Content-Type': 'application/json', ...(key ? { 'Idempotency-Key': key } : {}) } })
}

test('a short follow-up sends recomputed observations and exactly the attached question to the model once', async () => {
  const { app, requests } = setup(true, lessons, { change: 'zero', hint: '保留一条候选，再看编号。' })
  const response = await post(app, library, 'same-operation')
  assert.equal(response.status, 200)
  const reply = reviewResponse.parse(await response.json())
  assert.equal(reply.source, 'model')
  assert.match(reply.before, /编号 0、1/)
  assert.match(reply.current, /编号 0 · 找不到编号 1/)
  assert.match(reply.explanation, /周日原文仍在.*只有编号 0.*仍引用 \[1\]/)
  assert.equal(reply.advice.change, 'zero')
  const request = JSON.parse(requests[0]!)
  assert.equal(request.tools, undefined)
  const prompt = JSON.parse(request.messages.at(-1).content)
  assert.equal(prompt.originalQuestion, library.originalQuestion)
  assert.equal(prompt.question, '为什么没了？')
  assert.deepEqual(prompt.facts.changes, ['K 2 → 1'])
  assert.match(prompt.facts.fixed.join(' '), /编号起点 0/)
  assert.equal(prompt.facts.current, reply.current)
  assert.equal((await post(app, library, 'same-operation')).status, 409)
  assert.equal(requests.length, 1)
})

test('invalid or outdated requests never reach generation, including browser-supplied conclusions', async () => {
  const { app, requests } = setup()
  const { comparison } = library
  for (const extra of [{ answer: '通过' }, { messages: [] }, { question: ' ' }, { originalQuestion: 'x'.repeat(2001) },
    { comparison: { ...comparison, id: 'other' } }, { comparison: { ...comparison, supported: true } },
    { comparison: { ...comparison, before: { ...comparison.before, k: 3 } } },
    { comparison: { ...comparison, current: { ...comparison.current, zero: 1 } } },
    { comparison: { ...comparison, current: { ...comparison.current, result: '通过' } } },
    { comparison: { id: 'timeout', before: { cancel: false }, current: { cancel: true, timeout: 100 } } }])
    assert.equal((await post(app, { ...library, ...extra })).status, 400, JSON.stringify(extra))
  assert.equal((await post(app, { ...library, version: 'old' })).status, 409)
  assert.equal((await post(app, { ...library, revision: 1 })).status, 409)
  assert.equal((await post(setup(true, [sampling]).app, library)).status, 409)
  assert.deepEqual(requests, [])
})

test('without generation, a missing reference, a bad reference, missing material and cancellation stay distinct', async () => {
  const { app, requests } = setup(false)
  const read = async (input: unknown) => reviewResponse.parse(await (await post(app, input)).json())
  const absent = await read(library)
  assert.equal(absent.source, 'local')
  assert.equal(absent.advice.change, 'zero')
  const current = { ...library.comparison.current, zero: false }
  const repaired = await read({ ...library, comparison: { ...library.comparison, before: library.comparison.current, current } })
  assert.match(repaired.current, /引用支持回答/)
  const missing = await read({ ...library, comparison: { ...library.comparison, before: current, current: { ...current, omit: true } } })
  assert.match(missing.explanation, /没有周日原文/)
  assert.equal(missing.advice.change, 'omit')
  const cancelled = await read({ ...library, revision: verifications.timeout.revision, question: '为什么提前停了？',
    comparison: { id: 'timeout', before: { cancel: false }, current: { cancel: true } } })
  assert.match(cancelled.before, /TOOL_TIMEOUT · 300 ms · 允许继续/)
  assert.match(cancelled.current, /cancelled · 100 ms · 不可继续/)
  assert.match(cancelled.explanation, /100 ms.*用户.*取消.*早于 300 ms/)
  assert.deepEqual(requests, [])
})

test('only a registered single change is proposed, multi-factor comparisons undo one changed field', async () => {
  const initial = initialComparison(verifications.library)
  const changed = advance(advance(initial, 'zero'), 'k')
  assert.equal(changed.id, 'library')
  const facts = compare({ ...changed, before: verifications.library.initial })
  assert.match(facts.explanation, /不能单独归因/)
  assert.deepEqual(facts.options.map(option => option.change).sort(), ['k', 'zero'])
  assert.equal(advance(changed, 'cancel'), changed)
  for (const advice of [{ change: 'cancel', hint: 'wrong' }, { change: 'k', hint: 'wrong' },
    { change: 'zero', hint: 'wrong', values: { k: 2 } }, { change: ['k', 'omit'], hint: 'wrong' }]) {
    const { app, requests } = setup(true, lessons, advice)
    const result = reviewResponse.parse(await (await post(app, library)).json())
    assert.equal(result.source, 'local')
    assert.equal(result.advice.change, 'zero')
    assert.equal(requests.length, 1)
  }
})

const album = { version, revision: 1, question: '为什么赞给了芝麻？',
  comparison: { id: 'album', before: '回复时再看', current: '点击时记住', events: ['like', 'B', 'reply'] } }

test('点赞比较使用相同初值和操作顺序，仅允许切换写法，模型看不到聊天历史', async () => {
  const { app, requests } = setup(true, lessons, { change: 'strategy', hint: '看点击和回复时分别指向谁。' })
  const response = await post(app, album, 'one-replay')
  assert.equal(response.status, 200)
  const result = reviewResponse.parse(await response.json())
  assert.equal(result.source, 'model')
  assert.equal(result.before, '阿橘 1 赞 · 芝麻 9 赞')
  assert.equal(result.current, '阿橘 2 赞 · 芝麻 8 赞')
  assert.match(result.explanation, /本例中.*请求发给阿橘.*正在看芝麻.*点击时记住/)
  const request = JSON.parse(requests[0]!)
  const prompt = JSON.parse(request.messages.at(-1).content)
  assert.equal(request.tools, undefined)
  assert.equal(prompt.originalQuestion, undefined)
  assert.deepEqual(prompt.comparison, album.comparison)
  assert.equal(prompt.facts.current, result.current)
  assert.deepEqual(prompt.facts.options.map((o: { change: string }) => o.change), ['strategy'])
  assert.equal((await post(app, album, 'one-replay')).status, 409)
  assert.equal(requests.length, 1)
})

test('关闭生成仍能对照单次、多次点赞，翻回、回复后才翻、始终不翻和反向点赞', async () => {
  const { app, requests } = setup(false)
  const answer = async (comparison: unknown) => reviewResponse.parse(await (await post(app, { ...album, comparison })).json())
  const counter = { id: 'counter', before: '共用一个', current: '各自保存' }
  const one = await answer({ ...counter, events: ['A'] })
  assert.equal(one.source, 'local')
  assert.equal(one.before, '阿橘 1 赞 · 芝麻 1 赞')
  assert.equal(one.current, '阿橘 1 赞 · 芝麻 0 赞')
  assert.match(one.explanation, /各自保留一份 count/)
  const many = await answer({ ...counter, events: ['B', 'A', 'B'] })
  assert.equal(many.before, '阿橘 3 赞 · 芝麻 3 赞')
  assert.equal(many.current, '阿橘 1 赞 · 芝麻 2 赞')
  for (const events of [['like', 'reply'], ['like', 'reply', 'B'], ['like', 'B', 'A', 'reply']]) {
    const same = await answer({ ...album.comparison, events })
    assert.equal(same.before, '阿橘 2 赞 · 芝麻 8 赞')
    assert.equal(same.before, same.current)
    assert.match(same.explanation, /两种写法结果相同/)
  }
  const reverse = await answer({ ...album.comparison, events: ['B', 'like', 'A', 'reply'] })
  assert.equal(reverse.before, '阿橘 2 赞 · 芝麻 8 赞')
  assert.equal(reverse.current, '阿橘 1 赞 · 芝麻 9 赞')
  assert.deepEqual(requests, [])
})

test('不完整、乱序、两笔请求、改初值、改多项或过期时不生成归因', async () => {
  const { app, requests } = setup()
  for (const events of [undefined, [], ['like'], ['reply', 'like'], ['like', 'B'], ['like', 'like', 'reply'],
    ['like', 'reply', 'reply'], ['like', 'C', 'reply'], ['like', 'A', 'reply'], Array(17).fill('A')]) {
    assert.equal((await post(app, { ...album, comparison: { ...album.comparison, events } })).status, 400)
  }
  for (const extra of [{ counts: { A: 2, B: 8 } }, { beforeEvents: ['like', 'reply'] }, { current: '共用一个' },
    { result: '已成功' }, { events: ['A'], id: 'counter', before: '每次重建', current: '共用一个' }])
    assert.equal((await post(app, { ...album, comparison: { ...album.comparison, ...extra } })).status, 400)
  assert.equal((await post(app, { ...album, originalQuestion: '不应发送旧问题' })).status, 400)
  assert.equal((await post(app, { ...album, version: 'old' })).status, 409)
  assert.equal((await post(app, { ...album, revision: 99 })).status, 409)
  assert.equal((await post(setup(true, [sampling]).app, album)).status, 409)
  assert.deepEqual(requests, [])
})

test('越界建议不能改点赞顺序、计数或实验类型', async () => {
  for (const advice of [{ change: 'counterMode', hint: '换一个计数器' },
    { change: 'strategy', hint: '改成 99', counts: { B: 99 } }]) {
    const { app } = setup(true, lessons, advice)
    const result = reviewResponse.parse(await (await post(app, album)).json())
    assert.equal(result.source, 'local')
    assert.equal(result.advice.change, 'strategy')
    assert.equal(result.current, '阿橘 2 赞 · 芝麻 8 赞')
  }
})
