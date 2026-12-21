import { lstat, readdir, unlink } from 'node:fs/promises'
import { join } from 'node:path'

// One empty file per npm script shell. A nested or concurrent check can
// finish without clearing another one. Never inspect process arguments.
export async function testingActive(folder: string) {
  const entries = await readdir(folder).catch(() => [])
  let active = false
  for (const name of entries) {
    const pid = /^testing-([1-9]\d{0,8})$/.exec(name)?.[1]
    if (!pid || pid === '1') continue
    const path = join(folder, name)
    const marker = await lstat(path).catch(() => undefined)
    if (!marker?.isFile()) continue
    const age = Date.now() - marker.mtimeMs
    if (age < 0) continue
    if (age < 2 * 60 * 60_000) {
      try {
        process.kill(Number(pid), 0)
        active = true
        continue
      } catch (error) {
        if (!(error instanceof Error && 'code' in error && error.code === 'ESRCH')) continue
      }
    }
    await unlink(path).catch(() => {})
  }
  return active
}

// The ECS switch has an 11 minute timeout. Ignore a stale flag after a hard kill.
export async function deployingActive(path: string) {
  const marker = await lstat(path).catch(() => undefined)
  if (!marker?.isFile()) return false
  const age = Date.now() - marker.mtimeMs
  return age >= 0 && age < 12 * 60_000
}
