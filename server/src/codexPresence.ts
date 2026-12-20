import { readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'

// Undefined means disabled. No hook identifiers or timestamps cross the API boundary.
export async function codexWorking(folder: string, now = Date.now()) {
  try {
    const enabled = await stat(join(folder, 'enabled'))
    const active = join(folder, 'active')
    for (const name of await readdir(active)) {
      if (!/^[a-f0-9]{64}-[a-f0-9]{64}$/.test(name)) continue
      const marker = await stat(join(active, name)).catch(() => undefined)
      if (marker && marker.mtimeMs >= enabled.mtimeMs && marker.mtimeMs <= now && now - marker.mtimeMs < 300_000) return true
    }
    return false
  } catch {
    return undefined
  }
}
