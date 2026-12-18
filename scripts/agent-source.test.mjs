import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'
import { buildGuide, locateLine } from './agent-source.ts'

test('source markers reject missing or ambiguous lines and distinguish calls from declarations', () => {
  assert.equal(locateLine(['function stop() {', '  stop()'], 'stop()', 'Chat.tsx'), 1)
  assert.throws(() => locateLine(['stop()'], 'send()', 'Chat.tsx'), /Chat.tsx.*found 0/)
  assert.throws(() => locateLine(['stop()', '  stop()'], 'stop()', 'Chat.tsx'), /Chat.tsx.*found 2/)
})

test('every agent lesson step has the indicated original source and context in both modes', async () => {
  const guide = await buildGuide(() => {})
  for (const topic of Object.values(guide)) {
    for (const mode of ['practice', 'home']) {
      assert.ok(topic[mode].length, topic.label)
      for (const part of topic[mode]) {
        const lines = readFileSync(part.path, 'utf8').replaceAll('\r\n', '\n').split('\n')
        const shown = part.rows.map(row => row.map(([text]) => text).join(''))
        assert.deepEqual(shown, lines.slice(part.start - 1, part.start - 1 + shown.length))
        assert.ok(shown[part.line - part.start].trim())
        assert.equal(part.path.endsWith('/Chat.tsx'), mode === 'practice')
      }
    }
  }
})
