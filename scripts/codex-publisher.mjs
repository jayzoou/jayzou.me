// Standalone macOS agent. Never receives Hook stdin, a worktree or a transcript.
import { createPrivateKey, sign } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'

const endpoint = 'https://myapi.jayzou.me/api/activity/presence'

export async function publish(key, working, request = fetch, timestamp = Date.now()) {
  const body = working ? '1' : '0'
  const message = Buffer.from('jayzou.me/presence/v1/' + timestamp + '/' + body)
  const signature = sign(null, message, key).toString('base64url')
  const response = await request(endpoint, {
    method: 'POST', body, redirect: 'error', credentials: 'omit', signal: AbortSignal.timeout(5000),
    headers: { 'Content-Type': 'text/plain', Authorization: 'Ed25519 ' + timestamp + '.' + signature },
  })
  await response.body?.cancel()
  if (response.status !== 204) throw new Error('Presence HTTP ' + response.status)
}

// Serialize writes. Re-evaluate current state on retries instead of replaying
// a previous task after reconnection. No network traffic while idle.
export function createPublisher(send, clock = Date.now) {
  let active = false
  let next = 0
  return async working => {
    const now = clock()
    if (working === active && (!working || now < next)) return
    // The server might have accepted a request even if its response was lost.
    if (working) active = true
    try {
      await send(working)
      active = working
      next = now + 30_000
    } catch {
      next = 0
      throw new Error('Presence unavailable')
    }
  }
}

if (import.meta.main) {
  const { codexWorking } = await import('./codexPresence.ts')
  const key = createPrivateKey(readFileSync(new URL('./private.pem', import.meta.url)))
  const sync = createPublisher(working => publish(key, working))
  const folder = process.argv[2]
  for (;;) {
    try {
      await sync(await codexWorking(folder) ?? false)
      await wait(1000)
    } catch {
      await wait(5000)
    }
  }
}
