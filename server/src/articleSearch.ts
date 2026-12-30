import type { Knowledge, Source } from '../../shared/ai/contracts.js'
import { catalogMatches } from '../../shared/ai/catalogSearch.js'
import { searchKey, sourceLimit } from '../../shared/ai/ranking.js'
import { articleSource, resolveSources, searchArticles, versionedSource } from './knowledge.js'
import { retrieve, sectionSearch } from './retrieval.js'
import type { CatalogTrace } from '../../shared/ai/trace.js'
import { directoryTerm, situation, situations } from '../../shared/ai/discovery.js'

export function situationSource(knowledge: Knowledge, key: keyof typeof situations) {
  const { path, anchor } = situations[key]
  const article = knowledge.articles.find(a => a.path === path)
  const section = article?.sections.find(s => s.anchor === anchor)
  if (article && section) return { ...articleSource(article, section), showGuide: true }
}

export function nodeDestination(knowledge: Knowledge, query: string) {
  const name = /^(?:请)?(?:打开|查看|带我去|定位到|看看)?rag(?:教程)?(?:的|里)?(.+?)$/.exec(searchKey(query))?.[1]
  if (!name) return
  for (const article of knowledge.articles) {
    const section = article.sections.find(s => s.target && s.heading.split(' · ').some(term => searchKey(term) === name))
    if (section) return articleSource(article, section)
  }
}

// Directory fields select pages. Only a real section of the selected page can supply a quotation.
export function catalogSources(knowledge: Knowledge, query: string, enhanced: boolean, observe?: (result: CatalogTrace) => void): Source[] {
  const key = searchKey(query)
  const hits = catalogMatches(knowledge.articles, query, article => article)
  observe?.({ matched: hits.length, candidates: hits.slice(0, 6).map(({ row, titleMatch, named, work, exactTerms }, i) =>
    ({ path: row.path, titleMatch, named: !!named, work: !!work, exactTerms, rejected: i >= sourceLimit ? 'limit' : undefined })) })
  return hits.slice(0, sourceLimit).map(({ row: article, target }) => {
    const start = article.sections.find(section => section.anchor === (target?.startAt ?? article.catalog?.startAt))
    if (target || key === searchKey(article.catalog?.part ?? '')) return articleSource(article, start)
    if (key === searchKey(article.title) || article.aliases?.some(alias => searchKey(alias) === key)) return articleSource(article)
    const passage = enhanced
      ? sectionSearch(knowledge, query, undefined, article.path)[0]
      : searchArticles({ version: knowledge.version, articles: [article] }, query)[0]
    return passage ?? articleSource(article, start)
  })
}

// Keep directory results on the web, but only attach IDs that resolve to actual published text.
export function publicArticles(knowledge: Knowledge, query: string, enhanced = true): Source[] {
  return findArticles(knowledge, query, enhanced).map(source => {
    const reference = versionedSource(knowledge, source)
    return resolveSources(knowledge, [reference], true)[0] ? reference : source
  })
}

export function findArticles(knowledge: Knowledge, query: string, enhanced = true): Source[] {
  if (!query.trim()) {
    const latest = knowledge.articles.filter(a => a.catalog && !a.catalog.work)
      .sort((a, b) => (b.catalog?.publicationOrder ?? 0) - (a.catalog?.publicationOrder ?? 0))
    return (latest.length ? latest : knowledge.articles).slice(0, 5).map(article => articleSource(article))
  }
  const key = situation(query)
  if (key === 'coach') return []
  if (key === 'clarify') return [situationSource(knowledge, 'shared'), situationSource(knowledge, 'wrong')].flatMap(s => s ? [s] : [])
  const target = key ? situationSource(knowledge, key) : nodeDestination(knowledge, query)
  if (target) return [target]
  const term = directoryTerm(query)
  const matches = catalogSources(knowledge, term, enhanced)
  if (matches.length) return matches
  return (enhanced ? retrieve : searchArticles)(knowledge, term)
}
