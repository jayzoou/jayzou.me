// Standalone macOS agent. Never receives Hook stdin, a worktree or a transcript.
import { createPrivateKey, sign } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'

const endpoint = 'https://myapi.jayzou.me/api/activity/presence'

export async function publish(key, state, request = fetch, timestamp = Date.now()) {
  const version = typeof state === 'boolean' ? 'v1' : 'v2'
  const body = version === 'v1' ? (state ? '1' : '0') : JSON.stringify(state)
  const message = Buffer.from('jayzou.me/presence/' + version + '/' + timestamp + '/' + body)
  const signature = sign(null, message, key).toString('base64url')
  const response = await request(endpoint, {
    method: 'POST', body, redirect: 'error', credentials: 'omit', signal: AbortSignal.timeout(5000),
    headers: { 'Content-Type': 'text/plain', Authorization: 'Ed25519 ' + timestamp + '.' + signature },
  })
  await response.body?.cancel()
  if (response.status !== 204) throw new Error('Presence HTTP ' + response.status)
  return response.headers.get('X-Presence-Version')
}

// Serialize writes. Re-evaluate current state on retries instead of replaying
// a previous task after reconnection. No network traffic while idle.
export function createPublisher(send, clock = Date.now) {
  let active = 'false'
  let next = 0
  return async (working, track) => {
    const state = track ? { working, track: { title: track.title, artist: track.artist } } : working
    const token = JSON.stringify(state)
    const now = clock()
    if (token === active && (!state || now < next)) return
    // The server might have accepted a request even if its response was lost.
    try {
      await send(state)
      active = token
      next = now + (track ? 5000 : 30_000)
    } catch {
      active = undefined
      next = 0
      throw new Error('Presence unavailable')
    }
  }
}

if (import.meta.main) {
  const { codexWorking } = await import('./codexPresence.ts')
  const key = createPrivateKey(readFileSync(new URL('./private.pem', import.meta.url)))
  const sync = createPublisher(state => publish(key, state))
  const folder = process.argv[2]
  const music = process.argv[3] ? (await import('./neteaseMusic.ts')).createMusicReader(process.argv[3]) : undefined
  for (;;) {
    try {
      const [working, track] = await Promise.all([codexWorking(folder), music?.()])
      await sync(working ?? false, track)
      await wait(1000)
    } catch {
      await wait(5000)
    }
  }
}
