import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { getArticle } from '../content/catalog'
import { normalizeRoute } from '../lib/pageRoutes'
import { readArticleListOrigin } from '../lib/articleNavigation'

export default function ArticleReturnLink({ categoryPath, className, children }: {
  categoryPath: string; className?: string; children: ReactNode
}) {
  const location = useLocation()
  const state: unknown = location.state
  if (state && typeof state === 'object' && 'fromChat' in state && state.fromChat === true) {
    return <Link to="/" className={className}>← 回到刚才的问题</Link>
  }
  if (normalizeRoute(location.pathname) === categoryPath) return null
  const article = getArticle(location.pathname)
  const origin = readArticleListOrigin(state, categoryPath) ?? (article?.experiment && {
    path: categoryPath, search: '?branch=' + article.experiment.branch, articlePath: article.path,
  })
  return <Link to={{ pathname: categoryPath, search: origin?.search }} state={origin && { articleList: origin }}
    className={className}>{children}</Link>
}
