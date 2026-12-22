import assert from 'node:assert/strict'
import test from 'node:test'
import type { DeskPresence } from '../../shared/activity.js'
import { createDailyMood } from '../src/dailyMood.js'

function desk(time = '2026-12-21T08:00:00+08:00') {
  let now = Date.parse(time)
  const moods = createDailyMood(() => now)
  const advance = (seconds: number) => { now += seconds * 1000 }
  function run(state: DeskPresence, seconds: number, step = 5) {
    const gap = step === 30 ? 45_000 : 15_000
    moods.sample(state, gap)
    for (let i = 0; i < seconds; i += step) {
      advance(Math.min(step, seconds - i))
      moods.sample(state, gap)
    }
  }
  const play = (n: number, seconds = 30, artist = '甲') =>
    run({ working: false, track: { title: '歌' + n, artist } }, seconds)
  return { advance, play, run, read: moods.read, stop: () => run({ working: false }, 0, 30),
    work: (seconds: number) => run({ working: true }, seconds, 30) }
}

test('one daily mood survives stops and picks the highest milestone across activities', () => {
  const d = desk()
  for (let i = 1; i <= 5; i++) d.play(i)
  d.stop()
  assert.equal(d.read(), 'music5')
  d.work(3600)
  d.stop()
  d.advance(3600)
  d.work(3599)
  assert.equal(d.read(), 'music5')
  d.work(1)
  assert.equal(d.read(), 'work2')
  for (let i = 6; i <= 14; i++) d.play(i)
  assert.equal(d.read(), 'work2')
  d.play(15)
  assert.equal(d.read(), 'music15')
  d.work(3 * 3600 - 1)
  assert.equal(d.read(), 'music15')
  d.work(1)
  d.stop()
  d.advance(3600)
  assert.equal(d.read(), 'work5')
})

test('readers, missed signals, clock corrections and unrelated tasks cannot add Codex hours', () => {
  const d = desk()
  d.run({ working: false, writing: true, task: 'testing' }, 7200)
  d.work(7170)
  d.advance(30)
  assert.equal(d.read(), undefined)
  d.advance(15)
  d.work(0)
  d.advance(-30)
  d.work(30)
  assert.equal(d.read(), undefined)
  d.run({ working: true, track: { title: '歌', artist: '甲' } }, 10)
  d.advance(15)
  d.work(19)
  assert.equal(d.read(), undefined)
  d.work(1)
  assert.equal(d.read(), 'work2')
})

test('quick skips, pauses, gaps and repeat plays do not inflate the song count', () => {
  const d = desk()
  for (let i = 1; i <= 4; i++) d.play(i)
  d.stop()
  d.play(1)
  d.play(5, 29)
  d.play(6, 20)
  d.advance(15)
  d.play(6, 10)
  assert.equal(d.read(), undefined)
  d.play(1, 29, '乙')
  assert.equal(d.read(), undefined)
  d.play(1, 1, '乙')
  assert.equal(d.read(), 'music5')
})

test('Beijing midnight clears milestones, including in silence, and splits a live interval', () => {
  const d = desk('2026-12-21T21:59:50+08:00')
  d.work(7200)
  assert.equal(d.read(), 'work2')
  d.advance(10)
  assert.equal(d.read(), undefined)
  d.advance(10)
  d.work(7189)
  assert.equal(d.read(), undefined)
  d.work(1)
  assert.equal(d.read(), 'work2')
  d.advance(24 * 3600)
  assert.equal(d.read(), undefined)
  const music = desk('2026-12-21T23:57:40+08:00')
  for (let i = 1; i <= 4; i++) music.play(i)
  music.play(5, 30)
  for (let i = 1; i <= 4; i++) music.play(i)
  assert.equal(music.read(), undefined)
  music.play(5)
  assert.equal(music.read(), 'music5')
})
