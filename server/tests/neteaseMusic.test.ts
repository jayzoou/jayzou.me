import assert from 'node:assert/strict'
import test from 'node:test'
import { createMusicReader } from '../src/neteaseMusic.js'

const song = { title: 'The "I Love You" Song', artist: 'Miss Claudia/Pornorama/JJ Jones' }
const player = { ...song, bundleIdentifier: 'com.netease.163music', playing: true, playbackRate: 1 }
const paused = { ...player, playing: false, playbackRate: 0, artist: 'Miss Claudia' }

test('the Mac reader shares reads, ignores unrelated players and hides stopped or unavailable sessions', async () => {
  let now = 0
  let calls = 0
  let sample: unknown = [{ ...player, bundleIdentifier: 'com.apple.Music' }]
  const read = createMusicReader('test', async () => {
    calls++
    if (sample instanceof Error) throw sample
    return sample
  }, () => now)
  assert.deepEqual(await Promise.all([read(), read()]), [undefined, undefined])
  assert.equal(calls, 1)
  for (const value of [[paused], [{ ...player, artist: '' }], [{ ...player, playbackRate: 0 }], []]) {
    now += 1000
    sample = value
    assert.equal(await read(), undefined)
  }
  now += 1000
  sample = [player]
  assert.deepEqual(await read(), song)
  now += 1000
  sample = new Error('media-control unavailable')
  assert.equal(await read(), undefined)
})

test('skip transitions do not flash the old title, pause hides music and resume retains known credits', async () => {
  const next = { ...player, title: '另一首', artist: '歌手' }
  const samples = [player, paused, paused, { ...player, artist: paused.artist },
    { ...player, playbackRate: 0 }, next, undefined]
  let now = 0
  const read = createMusicReader('test', async () => [samples.shift()], () => now += 1000)
  assert.deepEqual(await read(), song)
  assert.equal(await read(), undefined)
  assert.deepEqual(await read(), song)
  assert.deepEqual(await read(), { title: next.title, artist: next.artist })
  assert.equal(await read(), undefined)
})
