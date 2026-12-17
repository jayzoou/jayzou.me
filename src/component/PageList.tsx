import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigation, useNavigationType, useSearchParams } from 'react-router-dom'
import type { Category } from '../content/catalog'
import { readArticleListOrigin } from '../lib/articleNavigation'
import { normalizeRoute } from '../lib/pageRoutes'

const PageList = ({ category, progress }: {
  category: Category
  progress?: Readonly<Record<string, { storageKey: string; stepCount: number }>>
}) => {
  const location = useLocation()
  const navigation = useNavigation()
  const pendingPath = navigation.location && normalizeRoute(navigation.location.pathname)
  const navigationType = useNavigationType()
  const [search, setSearch] = useSearchParams()
  const origin = readArticleListOrigin(location.state, category.path)
  const returnRow = useRef<HTMLAnchorElement>(null)
  const [highlight, setHighlight] = useState(false)
  const [hydrated, setHydrated] = useState(false)
  const [lessonStatus, setLessonStatus] = useState<Readonly<Record<string, 'started' | 'done'>>>({})
  const query = hydrated ? search.get('q') || '' : ''
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const published = category.articles.filter(page => page.status === 'published' &&
    terms.every(term => [page.title, page.description, page.experiment?.method, page.experiment?.condition]
      .join(' ').toLowerCase().includes(term)))
  const planned = category.articles.filter(page => page.status === 'planned')

  useEffect(() => setHydrated(true), [])

  useEffect(() => {
    if (!progress) return
    const next: Record<string, 'started' | 'done'> = {}
    for (const [path, episode] of Object.entries(progress)) {
      let trail: unknown
      try { trail = JSON.parse(localStorage.getItem(episode.storageKey) || 'null') } catch { continue }
      if (!Array.isArray(trail) || trail.some(action => typeof action !== 'string') || trail.length >= episode.stepCount) continue
      if (trail.length === episode.stepCount - 1) next[path] = 'done'
      else if (trail.length > 0) next[path] = 'started'
    }
    setLessonStatus(next)
  }, [progress, location.key, hydrated])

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
  }, [category.path, hydrated, location.key, navigationType])

  return <div className="page-list">
    <form className="article-search" role="search" onSubmit={event => event.preventDefault()}>
      <label className="sr-only" htmlFor="article-search">筛选{category.label}文章</label>
      <input id="article-search" type="search" value={query} placeholder="筛选文章"
        onChange={event => {
          const value = event.currentTarget.value
          setSearch(current => {
            const next = new URLSearchParams(current)
            if (value) next.set('q', value)
            else next.delete('q')
            return next
          }, { replace: true, preventScrollReset: true })
        }} />
    </form>
    {terms.length > 0 && <p className="article-search-results" role="status">{published.length ? `找到 ${published.length} 篇文章` : '没有匹配的文章，试试其他关键词。'}</p>}
    {published.length > 0 && <ul aria-label="已发布文章">
      {published.map((page, index) => {
        const returning = origin?.articlePath === page.path
        return <li key={page.path} style={{ animationDelay: `${Math.min(index, 8) * 30}ms` }}>
          {!terms.length && page.partTitle && <p className="article-part">{page.partTitle}</p>}
          <Link to={page.path} className="article-row" ref={returning ? returnRow : undefined}
            data-return-highlight={returning && highlight || undefined} data-pending={pendingPath === page.path || undefined}
            state={{ articleList: { path: category.path, search: location.search, articlePath: page.path } }}>
            <div>
              <h2>{page.title}{lessonStatus[page.path] && <span className="lesson-progress" data-status={lessonStatus[page.path]}>{lessonStatus[page.path] === 'done' ? '已完成' : '进行中'}</span>}</h2>
              <p className="page-description">{page.description}</p>
            </div>
            <span className="article-row-arrow" aria-hidden="true">→</span>
          </Link>
        </li>
      })}
    </ul>}
    {!terms.length && planned.length > 0 && <details className="planned-articles">
      <summary>待发布 <span>{planned.length} 篇</span></summary>
      <ul>{planned.map(page => <li key={page.path}>
        <div className="article-row"><div><h2>{page.title}</h2><p className="page-description">{page.description}</p></div></div>
      </li>)}</ul>
    </details>}
  </div>
}

export default PageList
