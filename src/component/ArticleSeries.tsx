import { skillOrigin } from '../lib/skillNavigation'
import { useContext, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { getArticle, getArticleEntry, getSeries, type Article, type Category } from '../content/catalog'
import { readArticleListOrigin } from '../lib/articleNavigation'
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
  const sameSeries = entry?.article.series && entry.article.series.id === getArticle(location.pathname)?.series?.id
  const search = mode?.[0] === false && sameSeries ? '?mode=read' : ''
  return <Link to={{ pathname, search, hash }} title={label} aria-label={label} rel={rel}
    state={origin ? { articleList: origin } : skillOrigin(location.state)}>{children}</Link>
}

export function SeriesNav({ article, category }: { article: Article; category: Category }) {
  if (!article.series) return null
  const { title, members, id } = getSeries(article.series.id)
  return <>
    <Link className={s.title} to={category.path + '/#series-' + id}>
      {title} <span>{members.indexOf(article) + 1}/{members.length}</span>
    </Link>
    <nav className={s.chapters} aria-label={category.label + ' · ' + title} data-knowledge-exclude>
      {members.map((item, i) => item === article
        ? <b key={item.path} aria-current="page" aria-label={'第 ' + (i + 1) + ' 篇，共 ' + members.length + ' 篇'}>{i + 1} {item.series?.topic}</b>
        : <SeriesLink key={item.path} to={item.path + '/'} label={'第 ' + (i + 1) + ' 篇　' + item.title}>{i + 1} {item.series?.topic}</SeriesLink>)}
    </nav>
  </>
}
