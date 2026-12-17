import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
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
  const origin = readArticleListOrigin(state, categoryPath)
  return <Link to={{ pathname: categoryPath, search: origin?.search }} state={origin && { articleList: origin }}
    className={className}>{children}</Link>
}
