import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { readArticleListOrigin } from '../lib/articleNavigation'

export default function ArticleReturnLink({ categoryPath, className, children }: {
  categoryPath: string; className?: string; children: ReactNode
}) {
  const state: unknown = useLocation().state
  if (state && typeof state === 'object' && 'fromChat' in state && state.fromChat === true) {
    return <Link to="/" className={className}>← 回到刚才的问题</Link>
  }
  const origin = readArticleListOrigin(state, categoryPath)
  return <Link to={{ pathname: categoryPath, search: origin?.search }} state={origin && { articleList: origin }}
    className={className}>{children}</Link>
}
