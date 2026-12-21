import { createPublicKey, verify } from 'node:crypto'
import type { DeskPresence, Track } from '../../shared/activity.js'

// A single Mac publishes to the single ECS process. No session IDs or history.
export function createPublicPresence(publicKey: string, clock = Date.now) {
  const key = createPublicKey({ key: Buffer.from(publicKey, 'base64'), format: 'der', type: 'spki' })
  if (key.asymmetricKeyType !== 'ed25519') throw new Error('Invalid presence public key')
  let latest = 0
  let until = 0
  let track: Track | undefined
  let writing = false
  let testing = false
  let pose: DeskPresence['pose']
  let deskUntil = 0
  let expiry: NodeJS.Timeout | undefined
  return {
    publish(header: string | undefined, value: '0' | '1' | DeskPresence) {
      const [, timestamp, signature] = /^Ed25519 (\d{13})\.([\w-]{86})$/.exec(header ?? '') ?? []
      if (!timestamp || !signature) return false
      const time = Number(timestamp)
      const now = clock()
      if (time <= latest || Math.abs(now - time) > 30_000) return false
      if (typeof value !== 'string' && value.pose && now - time >= 15_000) return false
      const version = typeof value === 'string' ? 'v1' : 'v2'
      const body = typeof value === 'string' ? value : JSON.stringify(value)
      const message = Buffer.from('jayzou.me/presence/' + version + '/' + timestamp + '/' + body)
      if (!verify(null, message, key, Buffer.from(signature, 'base64url'))) return false
      latest = time
      const state: DeskPresence = typeof value === 'string' ? { working: value === '1' } : value
      until = state.working ? now + 90_000 : 0
      track = state.track
      writing = !!state.writing
      testing = state.task === 'testing'
      pose = state.pose
      clearTimeout(expiry)
      deskUntil = (pose ? Math.min(time, now) : now) + 15_000
      if (track || pose) expiry = setTimeout(() => { track = pose = undefined }, deskUntil - now).unref()
      return true
    },
    read(): DeskPresence {
      const now = clock()
      const active = now < deskUntil
      return { working: now < until, ...(writing && active && { writing: true }),
        ...(testing && active && { task: 'testing' }), ...(pose && active && { pose }), track: active ? track : undefined }
    },
  }
}
