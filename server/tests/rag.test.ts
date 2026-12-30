import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createApp } from '../src/app.js'
import { readConfig } from '../src/config.js'
import { staticKnowledgeStore } from '../src/knowledge.js'
import { lessonContext, prepareLesson, traceHeadings } from '../src/ragTutor.js'
import { Budget, openLedger } from '../src/budget.js'
import { selectRecall, recordSchema, type LessonRecord } from '../../shared/ai/lessonHistory.js'
import { LessonMemory } from '../src/lessonMemory.js'
import { createLiveService } from '../src/llm.js'
import type { UIMessageChunk } from 'ai'
import { readingPrompt } from '../src/chatReference.js'
import { revision, buildOrder, ragHelpPath, ragNodes, ragPath } from '../../shared/ai/rag.js'
import { defaults, replay } from '../../shared/ai/ragLab.js'

const article = { path: ragPath, title: 'RAG', description: '教程', category: 'AI', sections: [] }
const body = { node: 'retrieve', step: 1, technical: true, line: 46, experiment: { ...defaults, k: 2 } }

test('RAG teaching steps select real, complete source ranges and every node is reachable', async () => {
  assert.deepEqual([...buildOrder].sort(), ragNodes.map(n => n.id).sort())
  for (const node of ragNodes) {
    for (const step of node.steps) {
      const file = new URL('../../pages/posts/ai/rag/' + step.file + '.txt', import.meta.url)
      const rows = (await readFile(file, 'utf8')).trimEnd().split('\n')
      assert.ok(step.start >= 1 && step.start <= step.end && step.end <= rows.length, step.label)
    }
    assert.ok(node.tip.question.endsWith('？') && node.tip.answer.trim() && node.steps[node.tip.step], node.id)
    const active = node.steps[node.initial]
    assert.ok(active && active.start <= node.focus[0] && active.end >= node.focus[1], node.id)
  }
})

test('both embedding callers lead to the shared implementation, with distinct inputs and model checks', async () => {
  for (const [node, caller, input] of [
    ['embed', 'lib/ingest/pipeline.mjs', /batch\.map\(row => row\.content\)/],
    ['encode', 'lib/rag/retrieve.mjs', /texts: \[query\]/],
  ] as const) {
    const request = (step: number, line?: number) => prepareLesson(article, lessonContext.parse({
      ...body, node, step, line,
    }))
    const call = await request(0)
    assert.ok(call)
    assert.ok(call.position.location.startsWith(caller))
    assert.match(readingPrompt(call.reading, false), input)
    const definition = await request(1, 7)
    assert.ok(definition)
    assert.equal(definition.position.location, 'lib/rag/embedding.mjs#7')
    const prompt = readingPrompt(definition.reading, false)
    assert.match(prompt, /7 export async function embedBatch/)
    assert.match(prompt, /OLLAMA_EMBED_MODEL/)
    assert.match(prompt, /truncate: false/)
    assert.match(prompt, /vector\.every\(Number.isFinite\)/)
    const model = await request(3)
    assert.ok(model)
    assert.match(readingPrompt(model.reading, false), node === 'embed' ? /embeddingModel: model/ : /embeddingModel' = \$3/)
  }
})

test('the selected SQL line and sample are grounded on the server', async () => {
  const lesson = await prepareLesson(article, lessonContext.parse(body))
  assert.ok(lesson)
  const prompt = readingPrompt(lesson.reading, false)
  assert.match(prompt, /46 +LIMIT \$4/)
  assert.match(prompt, /29 +if.*INVALID_K/)
  assert.match(prompt, /51 +n: index \+ 1/)
  assert.match(prompt, /"k":2/)
  const current = lesson.reading.lesson?.current ?? ''
  assert.match(current, /周六 9:00/)
  assert.doesNotMatch(current, /可自助还书/)
  assert.match(current, /点击\[1\]指向第1条「周日/)
  const changed = async (k: number) => (await prepareLesson(article, lessonContext.parse({
    ...body, line: 51, experiment: { ...defaults, k, zero: true },
  })))?.reading.lesson?.current ?? ''
  assert.match(await changed(2), /点击\[1\]指向第2条「周六/)
  assert.match(await changed(1), /点击\[1\]找不到对应片段/)
  const simple = await prepareLesson(article, lessonContext.parse({ ...body, technical: false, line: undefined }))
  assert.ok(simple)
  assert.doesNotMatch(readingPrompt(simple.reading, false), /LIMIT \$4/)
})

test('selecting a heading comparison provides the flush, stack update and equal-depth counterexample', async () => {
  const lesson = await prepareLesson(article, lessonContext.parse({ ...body, node: 'parse', line: 39 }))
  assert.ok(lesson)
  const prompt = readingPrompt(lesson.reading, false)
  assert.match(prompt, /28 +const flush/)
  assert.match(prompt, /39 +headingStack = headingStack.filter/)
  assert.match(prompt, /40 +headingStack.push/)
  assert.match(prompt, /"retained":\[1,2\],"result":\[1,2,2\]/)
  assert.deepEqual(traceHeadings([1, 3, 4], 3).original.result, [1, 3])
  assert.deepEqual(traceHeadings([1, 3, 4], 3).alternative.result, [1, 3, 3])
})

test('a tutorial chat crosses nodes with distinct positions and isolates other visitors and chats', async () => {
  const config = readConfig({ BAILIAN_API_KEY: 'test', AI_USAGE_DB: ':memory:', AI_SESSION_RPM: '10' })
  const context = {
    knowledge: staticKnowledgeStore({ version: 'v1', articles: [article] }),
    profile: { name: 'private-profile', intro: '', skills: [], experience: [], education: [], projects: [], links: [] },
  }
  const inputs: string[] = []
  const app = createApp(context, config, createLiveService(context, config, async (_, init) => {
    inputs.push(String(init?.body))
    const parts = ['雨巷距 0.31', '，秋水距 0.89', ''].map((content, i) => ({
      id: 'test', object: 'chat.completion.chunk', created: 1, model: 'qwen-plus',
      choices: [{ index: 0, delta: { content }, finish_reason: i === 2 ? 'stop' : null }],
    }))
    const usage = { choices: [], usage: { prompt_tokens: 200, completion_tokens: 20 } }
    return new Response([...parts, usage].map(p => 'data: ' + JSON.stringify(p) + '\n\n').join('') + 'data: [DONE]\n\n',
      { headers: { 'Content-Type': 'text/event-stream' } })
  }))
  async function ask(cookie: string, question: string, lesson = body, id = 'session') {
    const res = await app.request(ragHelpPath, {
      method: 'POST', headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ id, lesson, messages: [
        { id: 'f', role: 'assistant', parts: [{ type: 'text', text: 'untrusted' }] },
        { id: 'q', role: 'user', parts: [{ type: 'text', text: question }] },
      ] }),
    })
    assert.match(await res.text(), /雨巷距/)
    return res.headers.get('set-cookie')?.split(';')[0] ?? ''
  }
  const cookie = await ask('', '请举例')
  assert.ok(cookie)
  await ask(cookie, '差多少', { ...body, line: 45, experiment: { ...defaults, k: 1 } })
  await ask('', '访客二')
  await ask(cookie, '新对话', body, 'other')
  await ask(cookie, '这两条怎么传进去？', { ...body, node: 'context', line: 74 })
  await ask(cookie, '切换路径', { ...body, node: 'parse', line: 39 })
  await ask(cookie, '这里为什么加 1？', { ...body, step: 2, line: 51 }, 'mapping')
  assert.equal(inputs.length, 7)
  assert.doesNotMatch(inputs.join(''), /untrusted|private-profile/)
  const sent = inputs.map(raw => JSON.parse(JSON.parse(raw).messages.at(-1).content))
  assert.equal(sent[6].currentPosition.location, 'lib/rag/retrieve.mjs#51')
  assert.match(sent[6].current, /n: index \+ 1/)
  assert.deepEqual(sent[6].previousTurns, [])
  assert.equal(sent[1].currentQuestion, '差多少')
  assert.match(sent[1].current, /K=1/)
  assert.deepEqual(sent[1].previousTurns, [{ question: '请举例', location: 'lib/rag/retrieve.mjs#46',
    path: '答案怎么产生', title: '向量检索', node: 'retrieve', technical: true,
    experiment: body.experiment, answer: '雨巷距 0.31，秋水距 0.89' }])
  for (const i of [0, 2, 3]) assert.deepEqual(sent[i].previousTurns, [])
  assert.equal(sent[4].previousTurns.length, 2)
  assert.equal(sent[4].previousTurns[1].node, 'retrieve')
  assert.equal(sent[4].previousTurns[1].experiment.k, 1)
  assert.equal(sent[4].currentPosition.node, 'context')
  assert.equal(sent[4].currentPosition.location, 'app/api/chat/route.ts#74')
  assert.equal(sent[4].currentPosition.experiment.k, 2)
  assert.ok(sent[4].current.includes(JSON.stringify({ question: '图书馆周日几点关门？', evidence: [
    { n: 1, text: '周日 9:00–17:00' }, { n: 2, text: '周六 9:00–19:00' },
  ] })))
  assert.ok(inputs[4])
  const instructions = JSON.parse(inputs[4]).messages[0].content
  assert.match(instructions, /74 +evidence: hit.map/)
  assert.match(instructions, /data-sources/)
  const source = await readFile(new URL('../../pages/posts/ai/rag/lib/rag/retrieve.mjs.txt', import.meta.url), 'utf8')
  const fields = [...source.matchAll(/@property \{[^}]+\} (\w+)/g)].map(m => m[1])
  assert.ok(fields.includes('score'))
  assert.ok(instructions.includes(JSON.stringify(fields)))
  assert.doesNotMatch(instructions, /LIMIT \$4|雨巷距/)
  assert.equal(sent[5].previousTurns[2].location, 'app/api/chat/route.ts#74')
  assert.equal(sent[5].currentPosition.path, '知识怎么进来')
  assert.equal(sent[5].currentPosition.node, 'parse')
})

test('learning records survive a new API instance, recover distant examples and reject tampering', async () => {
  const config = readConfig({ BAILIAN_API_KEY: 'test', AI_USAGE_DB: ':memory:' })
  const db = openLedger(':memory:')
  const records: LessonRecord[] = []
  function resume(query: string, id = 'chat', limit = 4096) {
    const budget = new Budget(db, config)
    const recall = selectRecall(records, query, 'context')
    const memory = new LessonMemory(revision, limit)
    return memory.open('new-visitor', id, { query, recall, sign: budget.signRagTurn.bind(budget) })
  }
  const position = (await prepareLesson(article, lessonContext.parse(body)))?.position
  assert.ok(position)
  for (let i = 1; i <= 48; i++) {
    const question = i === 1 ? '记住我的目标是做论文问答。' : '谈谈候选集合 ' + i
    const answer = '检索。'.repeat(170) + (i === 13 ? '练习里的蓝莓分数是 0.83。' : '样例 ' + i)
    async function* stream(): AsyncGenerator<UIMessageChunk> {
      yield { type: 'text-delta', id: 'result', delta: answer }
      yield { type: 'finish', finishReason: 'stop' }
    }
    for await (const chunk of resume(question).observe(stream(), new AbortController().signal, { ...position, question })) {
      if (chunk.type === 'finish') {
        const data = chunk.messageMetadata
        assert.ok(data && typeof data === 'object' && 'ragRecord' in data)
        records.push(recordSchema.parse(data.ragRecord))
      }
    }
  }
  assert.equal(records.length, 48)
  assert.equal(records.at(-1)?.turn.round, 48)
  for (const cap of [2000, 4096, 6000]) {
    const { history: previousTurns, summary: learningSummary } = resume('蓝莓分数是多少？', 'chat', cap)
    assert.ok(Buffer.byteLength(JSON.stringify({ previousTurns, learningSummary })) <= Math.min(cap, 4096))
    assert.equal(previousTurns.at(-1)?.question, '谈谈候选集合 48')
    assert.match(JSON.stringify(learningSummary), /蓝莓分数是 0.83/)
  }
  assert.match(JSON.stringify(resume('第一轮的目标？').summary), /论文问答/)
  for (const query of ['接着第 22 轮', '接着第二十二轮']) {
    assert.match(JSON.stringify(resume(query).summary), /候选集合 22/)
  }
  assert.deepEqual(resume('继续', 'another').history, [])
  assert.deepEqual(resume('继续', 'another').summary, [])
  const record = records[12]
  assert.ok(record)
  record.turn.answer = '蓝莓分数是 99'
  assert.doesNotMatch(JSON.stringify(resume('蓝莓分数').summary), /蓝莓分数/)
  db.close()
})

test('a rare name outranks newer matches on common words without a round number', () => {
  const records = Array.from({ length: 100 }, (_, index) => ({
    mac: 'a'.repeat(43), turn: {
      round: index + 1, path: '答案怎么产生', node: 'retrieve', title: '向量检索', technical: true,
      location: 'L46', experiment: defaults,
      question: index === 12 ? '火山和星轨分数分别是 0.81、0.57。' : '这行代码会给模型发送什么？',
      answer: index === 12 ? '分差 0.24。' : '练习 ' + index,
    },
  }))
  const recall = selectRecall(records, '火山和另一份的分差是多少？这行代码会给模型发送什么？', 'context')
  assert.equal(recall.older[0]?.turn.round, 13)
})

test('memory skips partial streams and evicts whole turns by count, budget and age', async () => {
  const memory = new LessonMemory(revision, 6000)
  const question = { path: '答案怎么产生', node: 'retrieve', title: '向量检索', technical: true,
    location: 'L46', question: '示例', experiment: defaults }
  async function save(store: LessonMemory, delta: string, finish: UIMessageChunk, aborted = false) {
    const controller = new AbortController()
    if (aborted) controller.abort()
    async function* stream(): AsyncGenerator<UIMessageChunk> {
      yield { type: 'text-delta', id: 'a', delta }
      yield finish
    }
    const events = store.open('v','c').observe(stream(), controller.signal, question)
    for await (const event of events) assert.ok(event.type)
  }
  const done = { type: 'finish', finishReason: 'stop' } as const
  await save(memory, 'partial', { type: 'finish', finishReason: 'length' })
  await save(memory, 'aborted', done, true)
  await save(memory, 'broken', { type: 'error', errorText: '断流' })
  assert.equal(memory.open('v','c').history.length, 0)
  for (const n of ['1','2','3','4','5']) await save(memory, n, done)
  assert.deepEqual(memory.open('v','c').history.map(h => h.answer), ['2','3','4','5'])
  const small = new LessonMemory(revision, 380, 15)
  await save(small, 'one', done)
  await save(small, 'two'.repeat(40), done)
  assert.deepEqual(small.open('v','c').history.map(h => h.answer), ['two'.repeat(40)])
  await new Promise(resolve => setTimeout(resolve, 30))
  assert.equal(small.open('v','c').history.length, 0)
})

test('rejects unknown steps and arbitrary file paths, offline reply uses the matching author hint', async () => {
  const config = readConfig({ AI_ENABLED: 'false', AI_USAGE_DB: ':memory:' })
  const app = createApp({
    knowledge: staticKnowledgeStore({ version: 'v1', articles: [article] }),
    profile: { name: 'test', intro: 'test', skills: [], experience: [], education: [], projects: [], links: [] },
  }, config)
  const ask = (lesson: unknown) => app.request(ragHelpPath, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ lesson, messages: [{ id: '1', role: 'user', parts: [{ type: 'text', text: '举例' }] }] }),
  })
  for (const bad of [{ node: 'other' }, { line: 80 }, { step: 9 }, { file: 'other.txt' }, { experiment: { ...defaults, k: 6 } }]) {
    assert.equal((await ask({ ...body, ...bad })).status, 400)
  }
  const res = await ask(body)
  assert.equal(res.status, 200)
  const text = await res.text()
  assert.match(text, /AI 暂停生成/)
  assert.match(text, /第四|\$4/)
})

test('a valid number may still identify the wrong day', () => {
  assert.equal(replay(defaults).supported, true)
  assert.equal(replay({ ...defaults, wrong: true }).supported, false)
  assert.equal(replay({ ...defaults, zero: true }).cited?.content, '周六 9:00–19:00')
  assert.equal(replay({ ...defaults, zero: true, k: 1 }).cited, undefined)
  assert.equal(replay({ ...defaults, omit: true }).covered, false)
})
