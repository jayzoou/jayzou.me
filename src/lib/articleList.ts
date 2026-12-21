import { useHydrated } from './useHydrated'
import { useSearchParams } from 'react-router-dom'
import { categories, seriesCatalog, type Article, type Category } from '../content/catalog'

export interface ArticleRow {
  article: Article
  category: Category
}

export const publishedGroups = categories.map(category => ({
  category,
  rows: category.articles.filter(article => article.status === 'published').map(article => ({ article, category })),
})).filter(group => group.rows.length)

export function articleMatcher(query: string) {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean)

  return ({ article, category }: ArticleRow) => {
    const series = article.series && seriesCatalog[article.series.id]
    const text = [category.label, article.title, article.description, ...(article.searchTerms ?? []),
      series?.title, ...(series?.searchTerms ?? []), article.series?.topic,
      article.featured?.summary, article.experiment?.method, article.experiment?.condition]
      .join(' ').toLowerCase()
    return terms.every(term => text.includes(term))
  }
}

export function useArticleFilters() {
  const ready = useHydrated()
  const [params, setParams] = useSearchParams()
  const query = ready ? params.get('q') ?? '' : ''
  const categoryId = ready ? params.get('category') : null
  const matches = articleMatcher(query)

  function change(name: string, value: string) {
    // A second tap or keystroke can arrive before the router commits the previous render.
    const next = new URLSearchParams(window.location.search)
    if (value) next.set(name, value)
    else next.delete(name)
    setParams(next, { replace: true, preventScrollReset: true, flushSync: true })
  }

  return {
    query, categoryId, matches,
    onSearch: (value: string) => change('q', value),
    select: (id: string) => change('category', id),
  }
}
