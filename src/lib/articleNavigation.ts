import { getArticleEntry, startsFeaturedSeries } from '../content/catalog'
import { projectCases } from '../content/projects'
import { articlesPath, normalizeRoute } from './pageRoutes'

export function projectOrigin(state: unknown) {
  if (!state || typeof state !== 'object' || !('fromProject' in state)) return
  const project = projectCases.find(item => item.id === state.fromProject)
  if (!project) return
  const visit = 'projectVisit' in state && typeof state.projectVisit === 'string' ? state.projectVisit : undefined
  return { project, state: visit ? { projectVisit: visit } : undefined }
}

export interface ArticleListOrigin {
  path: string
  search: string
  articlePath: string
}

export function readArticleListOrigin(state: unknown, categoryPath?: string): ArticleListOrigin | undefined {
  if (!state || typeof state !== 'object' || !('articleList' in state)) return
  const origin = state.articleList
  if (!origin || typeof origin !== 'object' || !('path' in origin) || !('search' in origin) || !('articlePath' in origin)) return
  if (typeof origin.path !== 'string' ||
    typeof origin.search !== 'string' || typeof origin.articlePath !== 'string') return
  const entry = getArticleEntry(origin.articlePath)
  if (entry?.article.status !== 'published' || (categoryPath && entry.category.path !== categoryPath)) return
  const path = normalizeRoute(origin.path)
  if (path === '/') {
    if (!entry.article.featured && !startsFeaturedSeries(entry.article)) return
  } else if (path !== entry.category.path && path !== normalizeRoute(articlesPath)) return
  return { path: path === normalizeRoute(articlesPath) ? articlesPath : path, search: origin.search, articlePath: entry.article.path }
}
