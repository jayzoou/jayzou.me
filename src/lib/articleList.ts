import { showsArticleList } from './pageRoutes'
import { directoryTerm, situation, situations } from '../../shared/ai/discovery'
import { catalogMatches } from '../../shared/ai/catalogSearch'
import { useHydrated } from './useHydrated'
import { useSearchParams } from 'react-router-dom'
import { catalogSearchData, categories, publishedRows, works, type Article, type Category } from '../content/catalog'

export interface ArticleRow {
  article: Article
  category: Category
  reason?: string
}

export const publishedGroups = categories.map(category => ({ category, rows: publishedRows(category) })).filter(group => group.rows.length)
export const articleRows = publishedGroups.flatMap(group => group.rows)
export const workPages = works.flatMap(publishedRows)

export function searchRows(rows: ArticleRow[], query: string) {
  if (!query.trim()) return rows
  const scene = situation(query)
  if (scene === 'coach' || scene === 'clarify') return []
  if (scene) {
    const target = situations[scene]
    return rows.filter(row => row.article.path + '/' === target.path).map(row => ({
      ...row, article: { ...row.article, startAt: target.anchor },
      reason: target.hint,
    }))
  }
  return catalogMatches(rows, directoryTerm(query), ({ article, category }) => ({
    title: article.title, description: article.description, aliases: article.aliases, catalog: catalogSearchData(article, category),
  })).map(({ row, target }) => target
    ? { ...row, article: { ...row.article, part: target.part, startAt: target.startAt } }
    : row)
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
