import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { conversation, followUp, playback, replayStream, timing } from '../../shared/ai/streamLab.js'
import { streamPaths, streamNodes, streamPath, streamRevision } from '../../shared/ai/streaming.js'
import { defaults } from '../../shared/ai/streamState.js'
import { prepareStream, streamContext } from '../src/streamTutor.js'
import { revision } from '../../shared/ai/rag.js'
import { LessonMemory } from '../src/lessonMemory.js'
import { recordSchema } from '../../shared/ai/lessonHistory.js'
import { createHmac } from 'node:crypto'
import type { UIMessageChunk } from 'ai'

const article = { path: streamPath, title: '流式对话', description: '教程', category: 'AI', sections: [] }
const context = { node: 'decode', step: 0, line: 13, technical: true, experiment: defaults }

test('all stream nodes use complete day11 snapshots and non-overlapping map cells', async () => {
  for (const { nodes } of streamPaths) {
    assert.equal(new Set(nodes.map(n => n.lane + n.column)).size, nodes.length)
  }
  const ids = new Set()
  for (const node of streamNodes) {
    assert.ok(!ids.has(node.id))
    ids.add(node.id)
    assert.ok(node.tip.answer && node.steps[node.tip.step] && node.counter)
    for (const [i, step] of node.steps.entries()) {
      const file = new URL('../../pages/posts/ai/streaming/' + step.file + '.txt', import.meta.url)
      const lines = (await readFile(file, 'utf8')).trimEnd().split('\n')
      assert.ok(step.start > 0 && step.start <= step.end && step.end <= lines.length, step.label)
      if (i === node.initial) assert.ok(step.start <= node.focus[0] && step.end >= node.focus[1])
      assert.doesNotMatch(lines.join('\n'), /sk-[\w-]{12,}|\/Users\//)
    }
  }
})

test('split characters, CRLF and coalesced events yield identical content with distinct boundaries', () => {
  for (const split of ['byte', 'json', 'demo', 'all'] as const) {
    const rows = replayStream({ ...defaults, split })
    const last = rows.at(-1)!
    assert.ok(last.done)
    assert.equal(last.text, '你好青梧')
    assert.equal(last.buffer, '')
    if (split === 'all') assert.equal(last.events.length, 4)
  }
  const demo = replayStream(defaults)
  const partial = demo.find(row => row.hex.endsWith(' E4'))!
  assert.ok(partial)
  assert.ok(!partial.decoded.includes('你'))
  const waiting = demo.find(row => row.decoded.endsWith('\r'))!
  assert.ok(waiting.buffer.includes('你好'))
  assert.equal(waiting.events.length, 0)
  assert.equal(waiting.text, '')
  assert.ok(replayStream({ ...defaults, incremental: false }).at(-1)?.failed)
})

test('identical bubbles do not imply identical request history', () => {
  const completed = playback({ ...defaults, tick: replayStream(defaults).length - 1 })
  assert.equal(completed.messages.length, 3)
  for (const end of ['broken', 'stop'] as const) {
    const interrupted = playback({ ...defaults, end })
    assert.equal(interrupted.moment.text, completed.moment.text)
    assert.deepEqual(interrupted.messages, [followUp])
  }
  assert.deepEqual([1,2,3,4].map(turn => conversation({ ...defaults, turn }).messages.length), [1,3,3,5])
  assert.equal(conversation({ ...defaults, rollback: true }).messages.at(-2)?.content, '青梧')
  assert.equal(conversation({ ...defaults, session: 'B' }).messages.length, 1)
  assert.equal(conversation({ ...defaults, limit: 1 }).messages.length, 3)
  const cut = conversation({ ...defaults, budget: 96 })
  assert.equal(cut.omitted, 2)
  assert.ok(cut.bytes <= 96)
  const buffered = timing({ ...defaults, buffered: true })
  assert.equal(buffered.first, buffered.done)
  assert.ok(timing(defaults).paint < buffered.paint)
})

test('tutor rejects fabricated positions, scopes code to the selected line and binds memory to the course', async () => {
  for (const invalid of [{ line: 0 }, { technical: false }, { file: 'arbitrary' }, { experiment: { ...defaults, tick: 500 } }]) {
    assert.equal(streamContext.safeParse({ ...context, ...invalid }).success, false)
  }
  for (const invalid of [{ node: 'retrieve' }, { step: 9 }, { line: 1000 }]) {
    assert.equal(await prepareStream(article, { ...context, ...invalid }), undefined)
  }
  const materials = await prepareStream(article, context)
  assert.ok(materials)
  assert.match(materials.reading.lesson!.prompt, /13 +buffer \+= done/)
  assert.equal(materials.position.location, 'public/sse-parser.mjs#13')
  const sameId = 'same-browser'
  const query = '这里为什么要解码？'
  const sign = (id: string, data: string) => createHmac('sha256', id).update(data).digest('base64url')
  const stream = new LessonMemory('streaming:' + streamRevision, 4096)
  const rag = new LessonMemory(revision, 4096)
  const thread = stream.open('visitor', sameId, { sign, query, recall: { recent: [], older: [] } })
  async function* events(): AsyncGenerator<UIMessageChunk> {
    yield { type: 'text-delta', id: 't', delta: '编码' }
    yield { type: 'finish', finishReason: 'stop' }
  }
  const records = []
  for await (const event of thread.observe(events(), new AbortController().signal, { ...materials.position, question: query })) {
    if (event.type !== 'finish') continue
    const metadata = event.messageMetadata
    assert.ok(metadata && typeof metadata === 'object' && 'ragRecord' in metadata)
    records.push(recordSchema.parse(metadata.ragRecord))
  }
  const resume = { sign, query, recall: { recent: records, older: [] } }
  assert.equal(stream.open('visitor', sameId, resume).history.length, 1)
  assert.equal(rag.open('visitor', sameId, resume).history.length, 0)
})
