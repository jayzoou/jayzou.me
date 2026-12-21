import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorkStretch } from '../src/workStretch.js'

function desk() {
  let now = Date.parse('2026-12-21T12:00:00+08:00')
  const stretch = createWorkStretch(() => now, () => .5)
  const advance = (ms: number) => { now += ms }
  function work(seconds: number) {
    stretch.sample(true, 15_000)
    for (let elapsed = 0; elapsed < seconds; elapsed += 5) {
      advance(5000)
      stretch.sample(true, 15_000)
    }
  }
  return { advance, work, stop: () => stretch.sample(false, 15_000), visible: stretch.visible }
}

test('each uninterrupted work interval gives one short cue, independent of viewer count', () => {
  const d = desk()
  d.work(45 * 60 - 5)
  assert.equal(d.visible(), false)
  d.advance(5000)
  assert.equal(d.visible(), false) // Reading alone cannot start an animation.
  d.work(0)
  assert.equal(d.visible(), true)
  d.work(15)
  assert.equal(d.visible(), true)
  d.work(5)
  assert.equal(d.visible(), false)
  d.work(45 * 60 - 20)
  assert.equal(d.visible(), true)
  d.stop()
  assert.equal(d.visible(), false)
})

test('a stop, a missed heartbeat window or a clock rollback breaks continuity', () => {
  for (const gap of [0, 15_000, -60_000]) {
    const d = desk()
    d.work(44 * 60)
    if (gap) d.advance(gap)
    else d.stop()
    d.work(2 * 60)
    assert.equal(d.visible(), false)
    d.work(43 * 60)
    assert.equal(d.visible(), true)
    d.advance(15_000)
    assert.equal(d.visible(), false)
  }
})
