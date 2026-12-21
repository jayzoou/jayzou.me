// Also copied to the standalone Mac publisher. No runtime dependencies on the site.
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { promisify } from 'node:util'
import { setTimeout as wait } from 'node:timers/promises'
import type { Track } from '../../shared/activity.js'

const run = promisify(execFile)
const bundle = 'com.netease.163music'

export function mediaControlPath() {
  if (process.platform !== 'darwin') return
  return ['/opt/homebrew/bin/media-control', '/usr/local/bin/media-control'].find(path => existsSync(path))
}

async function query(binary: string) {
  // Avoid launching the media adapter all day when the player isn't running.
  const running = await run('/usr/bin/pgrep', ['-x', 'NeteaseMusic'], { timeout: 800 }).catch(() => undefined)
  if (!running) return
  const { stdout } = await run(binary, ['get', '--bundle-id=' + bundle, '--no-artwork'],
    { timeout: 1500, maxBuffer: 64 * 1024 })
  return JSON.parse(stdout) as unknown
}

function label(value: unknown) {
  if (typeof value !== 'string') return ''
  return value.replace(/[\p{Cc}\p{Cs}\u2028\u2029]/gu, ' ').trim().slice(0, 160)
    .replace(/\p{Cs}$/u, '').trim()
}

// Share one poll across all local subscribers and snapshots.
export function createMusicReader(binary: string, sample = query, clock = Date.now) {
  let current: Track | undefined
  let playing = false
  let next = 0
  let pending: Promise<Track | undefined> | undefined

  async function read() {
    try {
      const rows = await sample(binary)
      if (rows === undefined) next = clock() + 3000
      const row: unknown = Array.isArray(rows) && rows.find(item => item?.bundleIdentifier === bundle)
      if (!row || typeof row !== 'object' || !('title' in row) || !('artist' in row)) {
        current = undefined
        return
      }
      const title = label(row.title)
      const artist = label(row.artist)
      // NetEase sometimes drops featured artists while paused or after resuming.
      if (!title || !artist) current = undefined
      else if (current?.title !== title || !current.artist.startsWith(artist + '/')) current = { title, artist }
      return 'playing' in row && row.playing === true && 'playbackRate' in row
        && typeof row.playbackRate === 'number' && row.playbackRate > 0 ? current : undefined
    } catch {
      current = undefined
      return undefined
    }
  }

  async function refresh() {
    let track = await read()
    // A skip can briefly report the previous title as paused or at rate zero.
    if (playing && !track && current) {
      await wait(750)
      track = await read()
    }
    playing = !!track
    return track
  }

  return () => {
    if (pending) return pending
    const now = clock()
    if (now < next) return Promise.resolve(playing ? current : undefined)
    next = now + 900
    pending = refresh().finally(() => { pending = undefined })
    return pending
  }
}
