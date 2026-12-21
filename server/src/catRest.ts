// Also copied into the standalone Mac publisher. Only a cat pose leaves this module.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import type { RestPose } from '../../shared/activity.js'

const run = promisify(execFile)

async function quiet() {
  const { stdout } = await run('/usr/sbin/ioreg', ['-r', '-c', 'IOHIDSystem', '-d', '1'], {
    timeout: 1000, maxBuffer: 64 * 1024,
  })
  const value = /"HIDIdleTime"\s*=\s*(\d+)\s*$/m.exec(stdout)?.[1]
  // A single large reading (e.g. after wake) has the same weight as any other.
  return value !== undefined && Number(value) >= 15_000_000_000
}

export function createRestReader(sample = quiet, clock = Date.now, random = Math.random) {
  let last: number | undefined
  let elapsed = 0
  let limits: { stretch: number; yarn: number; nap: number } | undefined
  let pose: RestPose | undefined
  let pending: Promise<RestPose | undefined> | undefined

  function reset() {
    last = limits = pose = undefined
    elapsed = 0
  }

  async function poll() {
    const still = await sample().catch(() => false)
    const now = clock()
    const delta = last === undefined ? 0 : now - last
    if (!still || delta < 0 || delta > 15_000) reset()
    last = now
    if (!still) return
    if (!limits) {
      limits = { stretch: 90_000 + random() * 90_000, yarn: 300_000 + random() * 180_000, nap: 900_000 + random() * 600_000 }
    } else {
      elapsed += delta
    }
    pose = elapsed >= limits.nap ? 'nap' : elapsed >= limits.yarn ? 'yarn' : elapsed >= limits.stretch ? 'stretch' : undefined
    return pose
  }

  function read(busy = false) {
    if (busy) {
      reset()
      return Promise.resolve(undefined)
    }
    if (pending) return pending
    const delta = last === undefined ? Infinity : clock() - last
    if (delta >= 0 && delta < 5000) return Promise.resolve(pose)
    pending = poll().finally(() => { pending = undefined })
    return pending
  }
  return { read, reset }
}
