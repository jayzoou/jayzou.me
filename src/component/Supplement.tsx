import type { ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { getArticle, type Category } from '../content/catalog'
import { readArticleListOrigin } from '../lib/articleNavigation'
import { useHydrated } from '../lib/useHydrated'
import s from './Supplement.module.css'

export default function Supplement({ category, count, children }: {
  category: Category; count: number; children: ReactNode
}) {
  const location = useLocation()
  const ready = useHydrated()
  const target = readArticleListOrigin(location.state, category.path)?.articlePath
  // Open before the router restores scroll or an article row tries to regain focus.
  const open = ready && (new URLSearchParams(location.search).has('branch') ||
    !!(target && !getArticle(target)?.series) || window.history.state?.supplement === category.id)
  return <details className={s.extra} open={open} onToggle={event => {
    window.history.replaceState({ ...window.history.state,
      supplement: event.currentTarget.open ? category.id : undefined }, '')
  }}>
    <summary>选读 · {category.supplement} <span>{count} 篇</span></summary>
    {children}
  </details>
}
