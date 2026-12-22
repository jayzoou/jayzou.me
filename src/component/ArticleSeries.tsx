import { skillOrigin } from '../lib/skillNavigation'
import { useContext, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { getArticleEntry, getSeries, readingLink, type Article, type Category } from '../content/catalog'
import { projectOrigin, readArticleListOrigin } from '../lib/articleNavigation'
import { seriesPath } from '../lib/pageRoutes'
import { seriesMode } from './posts/event-loop/lessonMode'
import s from './ArticleSeries.module.css'

export function SeriesLink({ to, children, label, rel }: {
  to: string; children: ReactNode; label?: string; rel?: 'prev' | 'next'
}) {
  const mode = useContext(seriesMode)
  const location = useLocation()
  const [pathname, hash] = to.split('#')
  const entry = getArticleEntry(pathname)
  const origin = readArticleListOrigin(location.state, entry?.category.path)
  const current = getArticleEntry(location.pathname)
  const sameSeries = entry?.category.section === 'work' ? entry.category === current?.category
    : entry?.article.series && entry.article.series.id === current?.article.series?.id
  const search = mode?.[0] === false && sameSeries ? '?mode=read' : ''
  const project = sameSeries && projectOrigin(location.state)
  return <Link to={{ pathname, search, hash }} title={label} aria-label={label} rel={rel}
    state={origin ? { articleList: origin } : project ? { fromProject: project.project.id, ...project.state } : skillOrigin(location.state)}>{children}</Link>
}

export function SeriesNav({ article, category }: { article: Article; category: Category }) {
  if (category.section === 'work') {
    const parts = category.articles.filter(item => item.status === 'published')
    if (parts.length < 2) return null
    return <nav className={s.chapters} aria-label={category.label + ' · 作品导航'} data-knowledge-exclude>
      {parts.map(item => item === article
        ? <b key={item.path} aria-current="page">{item.part}</b>
        : <SeriesLink key={item.path} to={readingLink(item)}>{item.part}</SeriesLink>)}
    </nav>
  }
  if (!article.series) return null
  const { title, members, id } = getSeries(article.series.id)
  return <>
    <Link className={s.title} aria-label={title + ' ' + (members.indexOf(article) + 1) + '/' + members.length} to={seriesPath(category.id, id)}>
      <span className={s.seriesName}>{title} </span><span>{members.indexOf(article) + 1}/{members.length}</span>
    </Link>
    <nav className={s.chapters} aria-label={category.label + ' · ' + title} data-knowledge-exclude>
      {members.map((item, i) => item === article
        ? <b key={item.path} aria-current="page" aria-label={'第 ' + (i + 1) + ' 篇，共 ' + members.length + ' 篇'}><span className={s.ordinal}>{i + 1} </span>{item.series?.topic}</b>
        : <SeriesLink key={item.path} to={item.path + '/'} label={'第 ' + (i + 1) + ' 篇　' + item.title}><span className={s.ordinal}>{i + 1} </span>{item.series?.topic}</SeriesLink>)}
    </nav>
  </>
}
