// Standalone macOS agent. Never receives Hook stdin or a transcript.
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
  return response.headers
}

// Serialize writes. Re-evaluate current state on retries instead of replaying
// a previous task after reconnection. No network traffic while idle.
export function createPublisher(send, clock = Date.now) {
  let active = 'false'
  let next = 0
  return async (working, track, writing = false, testing = false, pose) => {
    const resting = !working && ['stretch', 'yarn', 'nap'].includes(pose)
    const state = writing || track || testing ? {
      working, ...(writing && { writing: true }), ...(testing && { task: 'testing' }),
      ...(track && { track: { title: track.title, artist: track.artist } }),
    } : resting ? { working: false, pose } : working
    const token = JSON.stringify(state)
    const now = clock()
    if (token === active && (!state || now < next)) return
    // The server might have accepted a request even if its response was lost.
    try {
      await send(state)
      active = token
      next = now + (typeof state === 'object' ? 5000 : 30_000)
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
  const binary = process.argv[3]
  const music = binary && !binary.startsWith('--') ? (await import('./neteaseMusic.ts')).createMusicReader(binary) : undefined
  const rest = process.argv.includes('--rest') ? (await import('./catRest.ts')).createRestReader() : undefined
  let testing
  if (process.argv.includes('--testing')) {
    const tests = readFileSync(new URL('./tests.txt', import.meta.url), 'utf8')
    const { testingActive } = await import('./deskTasks.ts')
    testing = () => testingActive(tests)
  }
  let writing
  if (process.argv.includes('--writing')) {
    const { posts, indexes } = JSON.parse(readFileSync(new URL('./writing.json', import.meta.url)))
    writing = (await import('./blogWriting.ts')).watchBlogWriting(posts, indexes)
  }
  for (;;) {
    try {
      const [working, track, running] = await Promise.all([codexWorking(folder), music?.(), testing?.()])
      const composing = writing?.read()
      const pose = await rest?.read(!!(working || track || composing || running))
      await sync(working ?? false, track, composing, running, pose)
      await wait(1000)
    } catch {
      rest?.reset()
      await wait(5000)
    }
  }
}
