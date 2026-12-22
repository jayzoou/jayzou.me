import type { Knowledge, Source } from '../../shared/ai/contracts.js'
import { catalogMatches } from '../../shared/ai/catalogSearch.js'
import { searchKey, sourceLimit } from '../../shared/ai/ranking.js'
import { articleSource, searchArticles } from './knowledge.js'
import { retrieve, sectionSearch } from './retrieval.js'

// Only unwrap explicit requests for a list. Keep spaces between independent search terms.
export function requestedTopic(query: string) {
  const text = query.normalize('NFKC').toLowerCase().trim().replace(/[。!?.]+$/, '').replace(/^(?:请)?(?:帮我|给我)?/, '')
  const match = /^(?:我想|我要)?(?:找(?:一篇|几篇|找)?|搜索|查找|打开|只看|只要|有哪些|有没有|有关于)(?:站内|博客里)?(?:关于)?\s*(.{1,80}?)(?:相关)?的?(?:文章|笔记|原文)$/.exec(text)
  const topicFirst = /^([a-z][a-z0-9]{1,39})\s*有哪些(?:相关)?的?(?:文章|笔记|原文)$/.exec(text)
  return (match?.[1] ?? topicFirst?.[1])?.replace(/[《》]/g, '').trim()
}

// Directory fields select pages. Only a real section of the selected page can supply a quotation.
export function catalogSources(knowledge: Knowledge, query: string, enhanced: boolean): Source[] {
  const key = searchKey(query)
  const hits = catalogMatches(knowledge.articles, query, article => article)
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

export function findArticles(knowledge: Knowledge, query: string, enhanced = true): Source[] {
  if (!query.trim()) {
    const latest = knowledge.articles.filter(a => a.catalog && !a.catalog.work)
      .sort((a, b) => (b.catalog?.publicationOrder ?? 0) - (a.catalog?.publicationOrder ?? 0))
    return (latest.length ? latest : knowledge.articles).slice(0, 5).map(article => articleSource(article))
  }
  const matches = catalogSources(knowledge, query, enhanced)
  if (matches.length) return matches
  const term = requestedTopic(query)
  if (term) {
    const topics = catalogSources(knowledge, term, enhanced)
    if (topics.length) return topics
  }
  return (enhanced ? retrieve : searchArticles)(knowledge, term || query)
}
