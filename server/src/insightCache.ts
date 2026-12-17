import { randomUUID } from 'node:crypto'
import type { UIMessageChunk } from 'ai'
import { contractVersion, insightSchema, type Insight, type Knowledge } from '../../shared/ai/contracts.js'
import { localReading } from './fallback.js'

type Article = Knowledge['articles'][number]
type Events = AsyncGenerator<UIMessageChunk>

// One cache per API instance. Model, prompt and output contract are fixed for its lifetime.
// Only complete public article summaries can be reused. Never keep chat or reader data.
export class InsightCache {
  private readonly completed = new Map<string, Insight>()
  private readonly pending = new Map<string, Promise<Insight | undefined>>()
  constructor(private readonly limit: number) {}

  lookup(key: string, article: Article) {
    const hit = this.completed.get(key)
    if (hit) {
      this.completed.delete(key)
      this.completed.set(key, hit)
    }
    const value = hit ?? this.pending.get(key)
    if (!value) return
    return async function* (signal: AbortSignal): Events {
      const data = await value
      if (signal.aborted) return
      if (!data) return yield* localReading(article)
      yield { type: 'start', messageId: randomUUID(), messageMetadata: { contractVersion } }
      yield { type: 'data-insight', data }
      yield { type: 'finish', finishReason: 'stop' }
    }
  }

  reserve(key: string, article: Article, version: string) {
    if (!this.limit) return
    let finish: (insight?: Insight) => void
    const pending = new Promise<Insight | undefined>(resolve => { finish = resolve })
    this.pending.set(key, pending)
    const settle = (result?: Insight) => {
      if (this.pending.get(key) !== pending) return
      this.pending.delete(key)
      if (result) {
        const oldest = this.completed.keys().next().value
        if (this.completed.size >= this.limit && oldest) this.completed.delete(oldest)
        this.completed.set(key, result)
      }
      finish(result)
    }
    return {
      cancel: () => settle(),
      async *observe(events: Events): Events {
        let result: Insight | undefined
        for await (const event of events) {
          if (event.type === 'data-insight') {
            const parsed = insightSchema.safeParse(event.data)
            if (parsed.success && parsed.data.contentVersion === version && parsed.data.articlePath === article.path
              && parsed.data.sources.every(s => s.path === article.path && article.sections.some(section => s.anchor === section.anchor))) {
              result = parsed.data
            }
          }
          if (event.type === 'abort' || event.type === 'error') settle()
          if (event.type === 'finish') settle(event.finishReason === 'stop' ? result : undefined)
          yield event
        }
      },
    }
  }
}
