import type { UIMessageChunk } from 'ai'
import { timingSafeEqual } from 'node:crypto'
import { experimentLabel, excerpt, recordSchema, type Exchange, type LessonPosition, type LessonRecord, type Recall } from '../../shared/ai/lessonHistory.js'

export type { Exchange, LessonPosition }
type Question = LessonPosition & { question: string }
type Turn = LessonRecord['turn']
type Sign = (id: string, data: string) => string
type Note = ReturnType<typeof note>
function note(t: Turn, query: string, size: number) {
  const flags = Object.entries(t.experiment).filter(([, value]) => value === true).map(([key]) => key)
  return { round: t.round, flags: flags.length ? flags : undefined, topic: t.title, at: t.location, k: 'k' in t.experiment ? t.experiment.k : undefined,
    scenario: 'protocol' in t.experiment || 'run' in t.experiment ? experimentLabel(t.experiment, t.path) : undefined,
    replay: 'tick' in t.experiment ? [t.experiment.tick, t.experiment.end] : undefined,
    question: excerpt(t.question, query, size), answer: excerpt(t.answer, query, size * 2) }
}

// UTF-8 bounds the serialized history even for code, emoji and escaped strings.
// Spend the reserved summary space on the strongest matches first.
export function compact(recent: Turn[], older: Turn[], query: string, limit: number) {
  const previousTurns: Turn[] = []
  const learningSummary: Note[] = []
  const history = { previousTurns, learningSummary }
  const bytes = () => Buffer.byteLength(JSON.stringify(history))
  const cap = Math.min(4096, limit)
  const brief = older.length ? Math.floor(cap * 0.42) : 0
  for (const t of [...recent].reverse()) {
    for (const size of [0, 180, 85, 36]) {
      previousTurns.unshift(size ? { ...t, question: excerpt(t.question, query, size),
        answer: excerpt(t.answer, query, size * 2) } : t)
      if (bytes() <= cap - brief) break
      previousTurns.shift()
    }
  }
  for (const t of older) {
    for (const size of [learningSummary.length ? 55 : 125, 32]) {
      learningSummary.push(note(t, query, size))
      if (bytes() <= cap) break
      learningSummary.pop()
    }
  }
  learningSummary.sort((a, b) => a.round - b.round)
  return history
}

type Thread = { turns: Exchange[]; expiry: NodeJS.Timeout }

// Only older clients without a recall payload need the short-lived in-process cache.
export class LessonMemory {
  private readonly threads = new Map<string, Thread>()
  constructor(private readonly revision: string, private readonly limit: number, private readonly ttl = 30 * 60_000, private readonly capacity = 128) {}

  private forget(key: string) {
    clearTimeout(this.threads.get(key)?.expiry)
    this.threads.delete(key)
  }

  private append(key: string, exchange: Exchange) {
    const turns = [...(this.threads.get(key)?.turns ?? []), exchange].slice(-4)
    // Drop whole pairs so that a truncated example can't change the meaning of a follow-up.
    while (turns.length && JSON.stringify(turns).length > this.limit) turns.shift()
    this.forget(key)
    if (!turns.length) return
    const oldest = this.threads.keys().next().value
    if (oldest && this.threads.size >= this.capacity) this.forget(oldest)
    const expiry = setTimeout(() => this.forget(key), this.ttl).unref()
    this.threads.set(key, { turns, expiry })
  }

  open(visitor: string, id: string, resume?: { recall: Recall; query: string; sign: Sign }) {
    const mac = (turn: Turn) => resume?.sign(id, JSON.stringify([this.revision, turn]))
    const verified = (records: LessonRecord[]) => records.flatMap(({ turn, mac: proof }) => {
      const expected = mac(turn)
      return expected && timingSafeEqual(Buffer.from(proof), Buffer.from(expected)) ? [turn] : []
    })
    const recent = verified(resume?.recall.recent ?? []).sort((a, b) => a.round - b.round)
    const older = verified(resume?.recall.older ?? [])
    const nextRound = 1 + Math.max(0, ...recent.concat(older).map(t => t.round))
    const packed = resume && compact(recent, older, resume.query, this.limit)
    const key = JSON.stringify([visitor, id])
    const save = (exchange: Exchange) => this.append(key, exchange)
    return {
      history: packed?.previousTurns ?? this.threads.get(key)?.turns ?? [],
      summary: packed?.learningSummary,
      async *observe(events: AsyncGenerator<UIMessageChunk>, signal: AbortSignal, question: Question) {
        let answer = ''
        let valid = true
        for await (const event of events) {
          if (event.type === 'text-delta') answer += event.delta
          if (event.type === 'abort' || event.type === 'error') valid = false
          if (event.type === 'finish' && event.finishReason === 'stop' && valid && !signal.aborted && answer.trim()) {
            const exchange = { ...question, answer: answer.trim() }
            if (!resume) save(exchange)
            else {
              // Normalize field order before signing. No browser-provided summary is trusted.
              const parsed = recordSchema.shape.turn.safeParse({ ...exchange, round: nextRound })
              if (parsed.success) {
                const ragRecord = { turn: parsed.data, mac: mac(parsed.data) }
                yield { ...event, messageMetadata: { ragRecord } }
                continue
              }
            }
          }
          yield event
        }
      },
    }
  }
}
