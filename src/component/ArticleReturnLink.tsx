import { skillOrigin } from '../lib/skillNavigation'
import { useHydrated } from '../lib/useHydrated'
import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { getArticle, startsFeaturedSeries } from '../content/catalog'
import { articlesPath, askPath, normalizeRoute, timelineEntryId, timelinePath } from '../lib/pageRoutes'
import { readArticleListOrigin } from '../lib/articleNavigation'

export default function ArticleReturnLink({ categoryPath, className, children }: {
  categoryPath: string; className?: string; children: ReactNode
}) {
  const location = useLocation()
  const state: unknown = useHydrated() ? location.state : null
  if (state && typeof state === 'object' && 'fromTimeline' in state && (state.fromTimeline === 'all' || state.fromTimeline === 'articles')) {
    const search = state.fromTimeline === 'articles' ? '?source=articles' : ''
    return <Link to={timelinePath + search + '#' + timelineEntryId(location.pathname)} className={className}>← 返回动态时间线</Link>
  }
  if (state && typeof state === 'object' && 'fromActivity' in state && state.fromActivity === true) {
    return <Link to="/#activity" className={className}>← 返回最近动态</Link>
  }
  if (state && typeof state === 'object' && 'fromChat' in state && state.fromChat === true) {
    return <Link to={askPath} className={className}>← 回到刚才的问题</Link>
  }
  const skill = skillOrigin(state)
  if (skill) return <Link to={skill.path} state={{ returnToSkill: true }} className={className}>← 返回技能图谱</Link>
  const article = getArticle(location.pathname)
  const origin = readArticleListOrigin(state, categoryPath) ?? (article?.experiment && {
    path: categoryPath, search: '?branch=' + article.experiment.branch, articlePath: article.path,
  })
  if (!origin && normalizeRoute(location.pathname) === categoryPath) return null
  const path = origin?.path ?? categoryPath
  const homeEntry = path === '/' && origin && getArticle(origin.articlePath)
  const label = homeEntry ? (startsFeaturedSeries(homeEntry) ? '返回首页' : '返回精选')
    : path === articlesPath ? '返回全部文章' : undefined
  return <Link to={{ pathname: path, search: origin?.search }} state={origin && { articleList: origin }}
    className={className}>{label ? '← ' + label : children}</Link>
}
