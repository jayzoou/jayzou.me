import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigation, useNavigationType } from 'react-router-dom'
import type { ArticleRow } from '../lib/articleList'
import { readArticleListOrigin } from '../lib/articleNavigation'
import { normalizeRoute } from '../lib/pageRoutes'

export default function ArticleRows({ label, rows, featured = false, grouped = false }: {
  label: string
  rows: ArticleRow[]
  featured?: boolean
  grouped?: boolean
}) {
  const location = useLocation()
  const navigation = useNavigation()
  const pendingPath = navigation.location && normalizeRoute(navigation.location.pathname)
  const navigationType = useNavigationType()
  const origin = readArticleListOrigin(location.state)
  const current = origin && normalizeRoute(origin.path) === normalizeRoute(location.pathname) ? origin.articlePath : undefined
  const returnRow = useRef<HTMLAnchorElement>(null)
  const [highlight, setHighlight] = useState(false)

  useEffect(() => {
    const row = returnRow.current
    if (!row) return
    const frame = requestAnimationFrame(() => {
      if (navigationType !== 'POP') row.scrollIntoView({ block: 'center' })
      const bounds = row.getBoundingClientRect()
      if (bounds.top >= 0 && bounds.bottom <= window.innerHeight) row.focus({ preventScroll: true })
      setHighlight(true)
    })
    const timer = window.setTimeout(() => setHighlight(false), 1200)
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); setHighlight(false) }
  }, [current, location.key, navigationType])

  const Heading = featured || grouped ? 'h3' : 'h2'
  return <ul aria-label={label}>
    {rows.map(({ article, category }) => {
      const returning = current === article.path
      return <li key={article.path}>
        <Link to={article.path + '/'} className="article-row" ref={returning ? returnRow : undefined}
          data-return-highlight={returning && highlight || undefined} data-pending={pendingPath === article.path || undefined}
          state={{ articleList: { path: location.pathname, search: location.search, articlePath: article.path } }}>
          <div>
            <Heading>{featured ? article.experiment?.method ?? article.title : article.title}</Heading>
            <p className="page-description">{featured ? article.featured?.summary : article.description}</p>
          </div>
          {featured && <span className="row-category">{category.label}</span>}
          <span className="article-row-arrow" aria-hidden="true">→</span>
        </Link>
      </li>
    })}
  </ul>
}
