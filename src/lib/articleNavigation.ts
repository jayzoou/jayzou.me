import { getArticleEntry } from '../content/catalog'
import { normalizeRoute } from './pageRoutes'

export interface ArticleListOrigin {
  path: string
  search: string
  articlePath: string
}

export function readArticleListOrigin(state: unknown, categoryPath: string): ArticleListOrigin | undefined {
  if (!state || typeof state !== 'object' || !('articleList' in state)) return
  const origin = state.articleList
  if (!origin || typeof origin !== 'object' || !('path' in origin) || !('search' in origin) || !('articlePath' in origin)) return
  if (typeof origin.path !== 'string' || normalizeRoute(origin.path) !== categoryPath ||
    typeof origin.search !== 'string' || typeof origin.articlePath !== 'string') return
  const entry = getArticleEntry(origin.articlePath)
  if (entry?.category.path !== categoryPath || entry.article.status !== 'published') return
  return { path: categoryPath, search: origin.search, articlePath: entry.article.path }
}
