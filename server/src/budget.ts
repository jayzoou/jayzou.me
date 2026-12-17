import { createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import { closeSync, openSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import type { LanguageModelMiddleware } from 'ai'
import type { Config } from './config.js'

const minute = 60000
const day = 1440 * minute
const micros = (yuan: number) => Math.round(yuan * 1e6)
export type Endpoint = 'chat' | 'guide' | 'insights' | 'event' | 'grammar'
export class Throttled extends Error {
  constructor(readonly retryAfter: number, readonly duplicate = false) { super('Request limited') }
}

export function period(now: number) {
  const date = new Date(now + 8 * 3600000).toISOString()
  return { date: date.slice(0, 10), month: date.slice(0, 7) }
}

export function openLedger(path: string) {
  if (path !== ':memory:') closeSync(openSync(path, 'a', 0o600))
  const db = new DatabaseSync(path, { timeout: 1500 })
  db.exec(`
    CREATE TABLE IF NOT EXISTS secret (id INTEGER PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS traffic (ip TEXT, at INTEGER);
    CREATE INDEX IF NOT EXISTS traffic_ip ON traffic(ip,at);
    CREATE INDEX IF NOT EXISTS traffic_age ON traffic(at);
    CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, visitor TEXT, ip TEXT, op TEXT, at INTEGER, expires INTEGER, date TEXT);
    CREATE INDEX IF NOT EXISTS jobs_op ON jobs(op);
    CREATE INDEX IF NOT EXISTS jobs_expiry ON jobs(expires);
    CREATE INDEX IF NOT EXISTS jobs_ip ON jobs(ip,at);
    CREATE INDEX IF NOT EXISTS jobs_visitor ON jobs(visitor,at);
    CREATE TABLE IF NOT EXISTS calls (id TEXT PRIMARY KEY, date TEXT, visitor TEXT, endpoint TEXT,
      model TEXT, input INTEGER, output INTEGER, cached INTEGER, cost INTEGER, pending INTEGER);
    CREATE INDEX IF NOT EXISTS calls_date ON calls(date);
  `)
  db.prepare('INSERT OR IGNORE INTO secret VALUES(1,?)').run(randomBytes(32).toString('hex'))
  return db
}

type Identity = { ip: string; visitor: string }
type Booking = Identity & { id: string; endpoint: Endpoint }
type Usage = { raw?: unknown; inputTokens: { total: number | undefined; cacheRead: number | undefined }; outputTokens: { total: number | undefined } }

// All workers on the same host must use the same local database. No prompt or reply is persisted.
export class Budget {
  private readonly key: string
  private lastCleanup = 0

  constructor(private readonly db: DatabaseSync, private readonly config: Config, private readonly clock = Date.now) {
    const key = db.prepare('SELECT value FROM secret WHERE id=1').get()?.value
    if (typeof key !== 'string' || key.length !== 64) throw new Error('Invalid ledger key')
    this.key = key
  }

  private transaction<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const value = fn()
      this.db.exec('COMMIT')
      return value
    } catch (error) {
      this.db.exec('ROLLBACK')
      throw error
    }
  }

  private hash(value: string) {
    return createHmac('sha256', this.key).update(value).digest('base64url')
  }

  signRagTurn(id: string, data: string) {
    return this.hash('rag-learning-v1:' + JSON.stringify([id, data]))
  }

  identify(address: string, cookie = '') {
    const now = this.clock()
    const ip = this.hash('ip:' + address)
    const [token, signature] = cookie.split('.')
    const valid = token && signature && /^[\w-]{43}$/.test(signature) &&
      timingSafeEqual(Buffer.from(signature), Buffer.from(this.hash('session:' + token))) && Number(token.split('_')[0]) > now
    const session = valid ? token : (now + this.config.AI_SESSION_SECONDS * 1000) + '_' + randomUUID()
    this.transaction(() => {
      if (!this.lastCleanup || now - this.lastCleanup > minute) {
        this.db.prepare('DELETE FROM traffic WHERE at <= ?').run(now - minute)
        this.db.prepare('DELETE FROM jobs WHERE at < ?').run(now - 2 * day)
        this.db.prepare('DELETE FROM calls WHERE date < ?').run(period(now - 62 * day).date)
        this.lastCleanup = now
      }
      if (!this.config.enforceModelQuotas) return
      const requests = this.db.prepare('SELECT count(*) AS n,min(at) AS oldest FROM traffic WHERE ip=? AND at>?').get(ip, now - minute)
      if (Number(requests?.n) >= this.config.AI_API_IP_RPM) throw new Throttled(retry(now, Number(requests?.oldest)))
      this.db.prepare('INSERT INTO traffic VALUES(?,?)').run(ip, now)
    })
    return { ip, visitor: this.hash('visitor:' + session), cookie: valid ? undefined : session + '.' + this.hash('session:' + session) }
  }

  private endpointLimit(endpoint: Endpoint) {
    const cfg = this.config
    return {
      chat: cfg.AI_CHAT_DAILY_TOKENS, insights: cfg.AI_INSIGHTS_DAILY_TOKENS, event: cfg.AI_EVENT_DAILY_TOKENS,
      grammar: cfg.AI_GRAMMAR_DAILY_TOKENS, guide: cfg.AI_GUIDE_DAILY_TOKENS,
    }[endpoint] ?? cfg.AI_DAILY_TOKENS
  }

  admit(identity: Identity, endpoint: Endpoint, operation?: string) {
    const cfg = this.config
    if (cfg.enforceModelQuotas && !this.endpointLimit(endpoint)) return
    const { ip, visitor } = identity
    const id = randomUUID()
    const now = this.clock()
    const { date } = period(now)
    // Bind replays to the source network even before a first Set-Cookie has arrived.
    const op = operation ? this.hash([ip, endpoint, operation].join(':')) : null
    return this.transaction(() => {
      if (op && this.db.prepare('SELECT 1 FROM jobs WHERE op=? AND (expires>? OR at>?)').get(op, now, now - cfg.AI_IDEMPOTENCY_SECONDS * 1000)) {
        throw new Throttled(cfg.AI_IDEMPOTENCY_SECONDS, true)
      }
      if (cfg.enforceModelQuotas) {
        const active = this.db.prepare('SELECT count(*) AS n,sum(ip=?) AS network,sum(visitor=?) AS session FROM jobs WHERE expires>?').get(ip, visitor, now)
        if (Number(active?.n) >= cfg.MAX_CONCURRENT_STREAMS || Number(active?.network) >= cfg.AI_IP_CONCURRENCY ||
          Number(active?.session) >= cfg.AI_SESSION_CONCURRENCY) throw new Throttled(3)
        for (const [key, value, rpm, daily] of [
          ['visitor', visitor, cfg.AI_SESSION_RPM, cfg.AI_SESSION_DAILY],
          ['ip', ip, cfg.AI_IP_RPM, cfg.AI_IP_DAILY],
        ] as const) {
          const row = this.db.prepare(`SELECT sum(date=?) AS daily, sum(at>?) AS n, min(at) FILTER (WHERE at>?) AS oldest FROM jobs WHERE ${key}=?`)
            .get(date, now - minute, now - minute, value)
          if (Number(row?.daily) >= daily) return
          if (Number(row?.n) >= rpm) throw new Throttled(retry(now, Number(row?.oldest)))
        }
      }
      const job = { visitor, ip, id, endpoint }
      this.db.prepare('INSERT INTO jobs VALUES(?,?,?,?,?,?,?)').run(id, visitor, ip, op, now, now + cfg.LLM_TIMEOUT_MS + minute, date)
      return new Turn(this, cfg, job)
    })
  }

  release(id: string) {
    this.db.prepare('UPDATE jobs SET expires=0 WHERE id=?').run(id)
  }

  private cost(input: number, output: number, cached = 0) {
    const cfg = this.config
    return Math.ceil((input - cached) * cfg.AI_INPUT_CNY_PER_MILLION + output * cfg.AI_OUTPUT_CNY_PER_MILLION +
      cached * (cfg.AI_CACHE_CNY_PER_MILLION ?? cfg.AI_INPUT_CNY_PER_MILLION))
  }

  private record(job: Booking, date: string, input: number, output: number, cost: number) {
    const id = randomUUID()
    this.db.prepare('INSERT INTO calls VALUES(?,?,?,?,?,?,?,?,?,1)').run(id, date, job.visitor, job.endpoint,
      this.config.BAILIAN_MODEL, input, output, 0, cost)
    return id
  }

  reserve(job: Booking, input: number, output: number, step: number) {
    const cfg = this.config
    const now = this.clock()
    const { date, month } = period(now)
    return this.transaction(() => {
      if (!this.db.prepare('SELECT 1 FROM jobs WHERE id=? AND visitor=? AND ip=? AND expires>?').get(job.id, job.visitor, job.ip, now)) return
      if (!cfg.enforceModelQuotas) {
        // Log the usual estimate until the provider reports actual usage, but
        // don't send a local token ceiling to the model.
        const id = this.record(job, date, input, output, this.cost(input, output))
        return { id, cap: undefined, saving: false }
      }
      const endpointLimit = this.endpointLimit(job.endpoint)
      const row = this.db.prepare(`SELECT sum(cost) AS monthly, sum(cost) FILTER (WHERE date=?) AS daily,
        sum(input+output) FILTER (WHERE date=?) AS tokens,
        sum(input+output) FILTER (WHERE date=? AND visitor=?) AS personal,
        sum(input+output) FILTER (WHERE date=? AND endpoint=?) AS feature
        FROM calls WHERE date>=? AND date<?`).get(date, date, date, job.visitor, date, job.endpoint, month + '-01', month + '-32')
      const monthly = micros(cfg.AI_MONTHLY_CNY)
      const daily = micros(cfg.AI_DAILY_CNY)
      const usedMonth = Number(row?.monthly)
      const usedDay = Number(row?.daily)
      const percent = (cost: number) => 100 * Math.max((usedMonth + cost) / monthly, (usedDay + cost) / daily)
      const saving = percent(0) >= cfg.AI_SAVE_PERCENT
      if (saving && (step > 0 || job.endpoint === 'insights')) return
      const cap = Math.min(output, saving ? cfg.AI_SAVE_OUTPUT : cfg.MAX_OUTPUT_TOKENS)
      const cost = this.cost(input, cap)
      if (usedDay + cost > daily || usedMonth + cost > monthly || Number(row?.tokens) + input + cap > cfg.AI_DAILY_TOKENS ||
        Number(row?.feature) + input + cap > endpointLimit || Number(row?.personal) + input + cap > cfg.AI_SESSION_DAILY_TOKENS) return
      const id = this.record(job, date, input, cap, cost)
      if (percent(0) < cfg.AI_WARN_PERCENT && percent(cost) >= cfg.AI_WARN_PERCENT) console.warn('AI budget warning (including reservations)', date)
      return { id, cap, saving }
    })
  }

  settle(id: string, input: number, output: number, cached: number) {
    const cost = this.cost(input, output, cached)
    const changed = this.db.prepare('UPDATE calls SET input=?,output=?,cached=?,cost=?,pending=0 WHERE id=? AND pending=1')
      .run(input, output, cached, cost, id).changes
    return changed === 1
  }
}

function retry(now: number, oldest: number) {
  return Math.max(1, Math.ceil((oldest + minute - now) / 1000))
}

export class Turn {
  private spent = 0
  private steps = 0
  private pending?: string
  private closed = false
  private tools = 0
  onModelCall?: () => void
  blocked = false
  saving = false
  constructor(private readonly budget: Budget, private readonly config: Config, private readonly job: Booking) {}

  release() {
    if (this.closed) return
    this.closed = true
    try { this.budget.release(this.job.id) } catch { console.warn('AI lease release failed') }
  }

  tool() {
    if (this.closed || ++this.tools > this.config.AI_MAX_TOOLS) this.deny()
  }

  private deny(): never {
    this.blocked = true
    throw new Error('AI budget unavailable')
  }

  private settle(usage: Usage) {
    // Compatible adapters may turn missing fields into zeros. Keep incomplete bills pending.
    if (!usage.raw || typeof usage.raw !== 'object' || !('prompt_tokens' in usage.raw) ||
      !('completion_tokens' in usage.raw) || usage.raw.prompt_tokens !== usage.inputTokens.total ||
      usage.raw.completion_tokens !== usage.outputTokens.total) return
    const input = usage.inputTokens.total
    const output = usage.outputTokens.total
    const cached = usage.inputTokens.cacheRead ?? 0
    if (!this.pending || input === undefined || output === undefined || input <= 0 ||
      ![input, output, cached].every(v => Number.isSafeInteger(v) && v >= 0 && v <= 100000000) || cached > input) return
    try {
      if (this.budget.settle(this.pending, input, output, cached)) {
        this.spent += input + output
        this.pending = undefined
      }
    } catch { console.warn('AI usage pending reconciliation') }
  }

  // The SDK runs this for EVERY provider request, including steps following tools.
  middleware(): LanguageModelMiddleware {
    return {
      transformParams: async ({ params }) => {
        const cfg = this.config
        if (this.closed || this.pending || this.blocked || params.abortSignal?.aborted || this.steps >= cfg.AI_MAX_STEPS) this.deny()
        const input = Buffer.byteLength(JSON.stringify([params.prompt, params.tools, params.responseFormat, params.toolChoice])) + 256
        const requested = params.maxOutputTokens ?? cfg.MAX_OUTPUT_TOKENS
        const output = cfg.enforceModelQuotas ? Math.min(requested, cfg.AI_MAX_TURN_TOKENS - this.spent - input) : requested
        if (cfg.enforceModelQuotas && (input > cfg.AI_MAX_INPUT_TOKENS || output <= 0)) this.deny()
        let reservation
        try { reservation = this.budget.reserve(this.job, input, output, this.steps) }
        catch { this.deny() }
        if (!reservation) this.deny()
        this.steps++
        this.pending = reservation.id
        this.saving = reservation.saving
        return { ...params, maxOutputTokens: reservation.cap }
      },
      wrapGenerate: async ({ doGenerate }) => {
        const result = await doGenerate()
        this.settle(result.usage)
        return result
      },
      wrapStream: async ({ doStream }) => {
        this.onModelCall?.()
        const result = await doStream()
        return { ...result, stream: result.stream.pipeThrough(new TransformStream({
          transform: (chunk, controller) => {
            if (chunk.type === 'finish') this.settle(chunk.usage)
            controller.enqueue(chunk)
          },
        })) }
      },
    }
  }
}
