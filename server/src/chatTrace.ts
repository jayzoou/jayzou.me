import type { Knowledge, Source } from '../../shared/ai/contracts.js'
import type { Ranking, ReportTrace } from '../../shared/ai/trace.js'
import type { Reading } from './chatReference.js'
import { retrieve } from './retrieval.js'
import { articleSource, searchArticles, versionedSource } from './knowledge.js'

// Emit only public locations. The set actually used for reading may be narrower
// than the search results (or include two passages from the same page).
export function locations(sources: Source[]) {
  return sources.map(({ path, anchor, chunkId }) => ({ path, anchor, chunkId }))
}

export function readingTrace(reading: Reading): NonNullable<Reading['event']> {
  return {
    ...reading.event ?? { stage: 'search', method: 'reference', basis: 'reading', duration: 0, paths: reading.sources.map(s => s.path) },
    version: reading.sources[0]?.version, passages: locations(reading.sources),
  }
}

export function lookup(knowledge: Knowledge, query: string, report?: ReportTrace, viaTool = false, enhanced = true) {
  const start = performance.now()
  let ranking: Ranking | undefined
  const sources = (enhanced ? retrieve : searchArticles)(knowledge, query, report ? value => { ranking = value } : undefined)
    .map(source => versionedSource(knowledge, source))
  report?.({ stage: 'search', method: viaTool ? 'tool' : 'search', version: knowledge.version, ranking, passages: locations(sources),
    duration: Math.round(performance.now() - start), paths: sources.map(source => source.path) })
  return sources
}

export function fixedSources(report: ReportTrace | undefined, focus?: Source, knowledge?: Knowledge, viaTool = false) {
  const start = performance.now()
  const sources = focus ? [focus] : knowledge?.articles.slice(0, 3).map(article => versionedSource(knowledge, articleSource(article))) ?? []
  report?.({ stage: 'search', method: focus ? 'reference' : 'list', version: focus?.version ?? knowledge?.version, viaTool: viaTool || undefined, passages: locations(sources),
    duration: Math.round(performance.now() - start), paths: sources.map(source => source.path) })
  return sources
}
