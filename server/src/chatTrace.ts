import type { Knowledge, Source } from '../../shared/ai/contracts.js'
import type { Ranking, ReportTrace } from '../../shared/ai/trace.js'
import { retrieve } from './retrieval.js'
import { articleSource, searchArticles } from './knowledge.js'

export function lookup(knowledge: Knowledge, query: string, report?: ReportTrace, viaTool = false, enhanced = true) {
  const start = performance.now()
  let ranking: Ranking | undefined
  const sources = (enhanced ? retrieve : searchArticles)(knowledge, query, report ? value => { ranking = value } : undefined)
    .map(source => ({ ...source, version: knowledge.version }))
  report?.({ stage: 'search', method: viaTool ? 'tool' : 'search', ranking,
    duration: Math.round(performance.now() - start), paths: sources.map(source => source.path) })
  return sources
}

export function fixedSources(report: ReportTrace | undefined, focus?: Source, knowledge?: Knowledge, viaTool = false) {
  const start = performance.now()
  const sources = focus ? [focus] : knowledge?.articles.slice(0, 3).map(article => ({ ...articleSource(article), version: knowledge.version })) ?? []
  report?.({ stage: 'search', method: focus ? 'reference' : 'list', viaTool: viaTool || undefined,
    duration: Math.round(performance.now() - start), paths: sources.map(source => source.path) })
  return sources
}
