import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigation, useNavigationType } from 'react-router-dom'
import { getSeries, type SeriesId } from '../content/catalog'
import type { ArticleRow } from '../lib/articleList'
import { readArticleListOrigin } from '../lib/articleNavigation'
import { normalizeRoute } from '../lib/pageRoutes'
import Supplement from './Supplement'

interface RowsProps {
  label: string
  rows: ArticleRow[]
  variant: 'index' | 'category' | 'featured' | 'series'
  searching?: boolean
}

export default function ArticleRows(props: RowsProps) {
  const { variant, rows, searching, label } = props
  if (searching || variant === 'featured' || variant === 'series') return <RowList {...props} />

  const groups = new Map<SeriesId, ArticleRow[]>()
  const singles: ArticleRow[] = []
  for (const row of rows) {
    const id = row.article.series?.id
    if (!id) singles.push(row)
    else {
      const chapters = groups.get(id) ?? []
      chapters.push(row)
      groups.set(id, chapters)
    }
  }
  if (!groups.size) return <RowList {...props} />

  const category = singles[0]?.category
  const Heading = variant === 'index' ? 'h3' : 'h2'
  return <>
    {[...groups].map(([id, chapters]) => {
      const series = getSeries(id)
      return <div key={id} className="article-group" id={'series-' + id}>
        <div className="group-heading">
          <Heading>{series.title}</Heading>
          <span>系列 · {series.countLabel}</span>
        </div>
        <p>{series.description}</p>
        <RowList {...props} group="chapters" rows={chapters} label={groups.size === 1 && !singles.length ? label : series.title} />
      </div>
    })}
    {category?.supplement ? <Supplement category={category} count={singles.length}>
      <RowList {...props} group="singles" rows={singles} label={category.supplement} />
    </Supplement> : singles.length > 0 && <div className="article-group">
      <div className="group-heading"><Heading>独立文章</Heading></div>
      <RowList {...props} group="singles" rows={singles} label="独立文章" />
    </div>}
  </>
}

function RowList({ variant, label, rows, group, searching }: RowsProps & { group?: 'chapters' | 'singles' }) {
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

  const featured = variant === 'featured'
  const chapters = group === 'chapters'
  const inGroup = variant === 'category' ? 'h3' : 'h4'
  const Heading = group ? inGroup : variant === 'category' ? 'h2' : 'h3'
  const List = chapters ? 'ol' : 'ul'
  return <List aria-label={label} className={chapters ? 'chapter-list' : undefined}>
    {rows.map(({ article, category }, index) => {
      const returning = current === article.path
      const series = article.series && getSeries(article.series.id)
      const start = variant === 'series' && series
      const position = series && (series.members.indexOf(article) + 1) + '/' + series.members.length
      return <li key={article.path}>
        <Link to={article.path + '/'} className="article-row" ref={returning ? returnRow : undefined}
          data-return-highlight={returning && highlight || undefined} data-pending={pendingPath === article.path || undefined}
          state={{ articleList: { path: location.pathname, search: location.search, articlePath: article.path } }}>
          {chapters && <span aria-hidden="true" className="chapter-number">{String(index + 1).padStart(2, '0')}</span>}
          <div>
            <Heading>{start ? start.title : article.title}</Heading>
            {featured && position && <span className="featured-position">系列 {position}</span>}
            {start ? <>
              <p>{start.homeSummary ?? start.members.map(item => item.series?.topic).join(' · ')}</p>
              <span className="sr-only">从第一篇开始</span>
            </> : !chapters && <>
              {searching && series && <span className="row-series">{series.title} · {position}</span>}
              <p className="page-description">{featured ? article.featured?.summary : article.description}</p>
            </>}
          </div>
          {chapters && category.supplement && <span className="chapter-topic">{article.series?.topic}</span>}
          {start && <span className="row-count">{start.countLabel}</span>}
          {featured && <span className="row-category">{category.label}</span>}
          <span className="article-row-arrow" aria-hidden="true">→</span>
        </Link>
      </li>
    })}
  </List>
}
