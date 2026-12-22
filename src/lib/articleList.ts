import { showsArticleList } from './pageRoutes'
import { searchKey } from '../../shared/ai/ranking'
import { useHydrated } from './useHydrated'
import { useSearchParams } from 'react-router-dom'
import { articleMethods, methodIds, articleTopics, categories, publishedRows, getSeries, topicIds, works, type Article, type Category } from '../content/catalog'

export interface ArticleRow {
  article: Article
  category: Category
  reason?: string
}

export const publishedGroups = categories.map(category => ({ category, rows: publishedRows(category) })).filter(group => group.rows.length)
export const articleRows = publishedGroups.flatMap(group => group.rows)
export const workPages = works.flatMap(publishedRows)

export function searchRows(rows: ArticleRow[], query: string) {
  const terms = query.normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean)
  if (!terms.length) return rows
  const phrase = terms.join('')
  const identifiers = terms.filter(term => /^[a-z][a-z0-9]*$/.test(term))

  return rows.flatMap(row => {
    const { article, category } = row
    const series = article.series && getSeries(article.series.id)
    const title = searchKey(article.title)
    const names = [article.part, ...(article.aliases ?? [])].map(name => searchKey(name ?? ''))
    const fields = [category.label, article.description, ...(article.searchTerms ?? []),
      series?.title, ...(series?.searchTerms ?? []), article.series?.topic,
      article.featured?.summary, article.teaser,
      ...methodIds.filter(id => article.methods?.[id]).map(id => articleMethods[id].label),
      ...topicIds.filter(id => article.topics?.[id]).map(id => articleTopics[id].label)]
    const text = [title, ...names, ...fields.map(field => field && searchKey(field))].join(' ')
    if (!terms.every(term => text.includes(term))) return []
    const titleMatch = title === phrase ? 3 : title.includes(phrase) ? 2 : terms.every(term => title.includes(term)) ? 1 : 0
    const target = article.searchTarget
    const result = target && terms.includes(searchKey(target.term))
      ? { ...row, article: { ...article, part: target.part, startAt: target.startAt } }
      : row
    // Look for word boundaries before searchKey removes spaces (AI Agent vs AGENTS.md).
    const words = identifiers.length
      ? [article.title, article.part, ...(article.aliases ?? []), ...fields].join(' ').normalize('NFKC').toLowerCase().match(/[a-z0-9]+/g)
      : undefined
    const exactTerms = identifiers.filter(term => words?.includes(term)).length
    return [{ row: result, titleMatch, named: Number(names.includes(phrase)), exactTerms }]
  }).sort((a, b) => b.titleMatch - a.titleMatch || b.named - a.named || b.exactTerms - a.exactTerms).map(hit => hit.row)
}

export function useArticleFilters(page: 'index' | 'category' = 'category') {
  const ready = useHydrated()
  const [params, setParams] = useSearchParams()
  const query = ready ? params.get('q') ?? '' : ''
  const categoryId = ready ? params.get('category') : null

  function change(fields: Record<string, string>) {
    // A second tap or keystroke can arrive before the router commits the previous render.
    const next = new URLSearchParams(window.location.search)
    for (const [key, value] of Object.entries(fields)) {
      next.delete(key)
      if (value) next.set(key, value)
    }
    setParams(next, { replace: true, preventScrollReset: true, flushSync: true })
  }

  return {
    ready, query, categoryId,
    list: ready && showsArticleList(params),
    onSearch: (q: string) => change(page === 'index' ? { q, view: 'list' } : { q }),
    select: (category: string) => change({ category, view: 'list' }),
    showList: () => change({ view: 'list' }),
    explore: () => change({ q: '', category: '', view: '' }),
  }
}
