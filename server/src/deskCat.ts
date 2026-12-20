import { createHmac, randomBytes } from 'node:crypto'
import { closeSync, openSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { z } from 'zod'
import { catActions, visitorPattern, type CatResult } from '../../shared/deskCat.js'
import { Throttled } from './budget.js'
import type { Config } from './config.js'

export const catRequest = z.strictObject({ action: z.enum(catActions), visitorId: z.string().regex(visitorPattern) })

function openCounter(path: string) {
  if (path !== ':memory:') closeSync(openSync(path, 'a', 0o600))
  const db = new DatabaseSync(path, { timeout: 500 })
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS cat_secret (id INTEGER PRIMARY KEY, key BLOB NOT NULL);
      CREATE TABLE IF NOT EXISTS cat_visitors (
        action TEXT NOT NULL CHECK(action IN ('pet','feed')), visitor BLOB NOT NULL,
        PRIMARY KEY(action,visitor)
      ) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS cat_traffic (network BLOB NOT NULL, at INTEGER NOT NULL, added INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS cat_traffic_age ON cat_traffic(at);
      CREATE INDEX IF NOT EXISTS cat_traffic_source ON cat_traffic(network,at);
    `)
    db.prepare('INSERT OR IGNORE INTO cat_secret VALUES(1,?)').run(randomBytes(32))
    const key = db.prepare('SELECT key FROM cat_secret WHERE id=1').get()?.key
    if (!(key instanceof Uint8Array) || key.length !== 32) throw new Error('Invalid cat counter key')
    const hash = (value: string) => createHmac('sha256', key).update(value).digest()
    const expire = db.prepare('DELETE FROM cat_traffic WHERE at <= ?')
    const recent = db.prepare('SELECT count(*) AS requests, sum(added) AS additions, min(at) AS oldest FROM cat_traffic WHERE network=?')
    const record = db.prepare('INSERT INTO cat_traffic VALUES(?,?,?)')
    const add = db.prepare('INSERT INTO cat_visitors VALUES(?,?) ON CONFLICT(action,visitor) DO NOTHING')
    const total = db.prepare('SELECT count(*) AS n FROM cat_visitors WHERE action=?')

    return ({ action, visitorId }: z.infer<typeof catRequest>, address: string): CatResult => {
      const network = hash('ip:' + address)
      const now = Date.now()
      db.exec('BEGIN IMMEDIATE')
      try {
        expire.run(now - 60_000)
        const traffic = recent.get(network)
        // Allow repeat play, but limit how quickly one network can add fresh identities.
        const retry = Math.max(1, Math.ceil((Number(traffic?.oldest) + 60_000 - now) / 1000))
        if (Number(traffic?.requests) >= 60) throw new Throttled(retry)
        const added = add.run(action, hash(action + ':' + visitorId)).changes
        if (added && Number(traffic?.additions) >= 10) throw new Throttled(retry)
        record.run(network, now, added)
        const count = Number(total.get(action)?.n)
        db.exec('COMMIT')
        return { action, count, firstTime: !!added }
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    }
  } catch (error) {
    db.close()
    throw error
  }
}

export function createCatCounter(config: Config) {
  const path = config.DESK_CAT_DB ?? (config.AI_USAGE_DB === ':memory:' ? ':memory:' : join(dirname(config.AI_USAGE_DB), '.desk-cat.sqlite'))
  let counter: ReturnType<typeof openCounter> | undefined
  return (input: z.infer<typeof catRequest>, address: string) => {
    counter ??= openCounter(path)
    return counter(input, address)
  }
}
