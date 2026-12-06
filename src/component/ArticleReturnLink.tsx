import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { readArticleListOrigin } from '../lib/articleNavigation'

export default function ArticleReturnLink({ categoryPath, className, children }: {
  categoryPath: string; className?: string; children: ReactNode
}) {
  const origin = readArticleListOrigin(useLocation().state, categoryPath)
  return <Link to={{ pathname: categoryPath, search: origin?.search }} state={origin && { articleList: origin }}
    className={className}>{children}</Link>
}
