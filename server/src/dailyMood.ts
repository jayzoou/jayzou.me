import { createHash } from 'node:crypto'
import type { DailyMood, DeskPresence } from '../../shared/activity.js'

const hour = 3_600_000
const day = 24 * hour
const midnight = (time: number) => Math.floor((time + 8 * hour) / day) * day - 8 * hour

// One Mac, one clock. Public readers can see the winning mood, never the counters.
export function createDailyMood(clock = Date.now) {
  let start = midnight(clock())
  let work = 0
  const songs = new Set<string>()
  let playing: string | undefined
  let played = 0
  let last = 0
  let until = 0
  let coding = false

  function rollOver(now: number) {
    if (now < start + day) return
    start = midnight(now)
    work = played = 0
    songs.clear()
  }

  function sample({ working, track }: DeskPresence, maxGap: number) {
    const now = clock()
    rollOver(now)
    if (now < last) {
      // Do not count the same time twice after a clock correction.
      until = 0
      return
    }
    // The previous heartbeat's format determines how long its signal lasts.
    const elapsed = now < until ? now - Math.max(last, start) : 0
    if (coding) work = Math.min(5 * hour, work + elapsed)
    if (songs.size < 15) {
      const song = track && createHash('sha256').update(JSON.stringify([track.title, track.artist])).digest('hex')
      if (playing && now < until) {
        played += elapsed
        if (played >= 30_000) songs.add(playing)
      }
      if (song !== playing || now >= until) played = 0
      playing = song
    } else {
      playing = undefined
    }
    coding = working
    last = now
    until = now + maxGap
  }

  function read(): DailyMood | undefined {
    const now = clock()
    rollOver(now)
    if (now < start) return
    if (work >= 5 * hour) return 'work5'
    if (songs.size >= 15) return 'music15'
    if (work >= 2 * hour) return 'work2'
    if (songs.size >= 5) return 'music5'
  }

  return { sample, read }
}
