import { skillOrigin } from '../lib/skillNavigation'
import { useHydrated } from '../lib/useHydrated'
import { Link, useLocation } from 'react-router-dom'
import { getArticle, startsFeaturedSeries, type Category } from '../content/catalog'
import { projectPath } from '../content/projects'
import { articleListPath, articlePointId, articlesPath, askPath, showsArticleList, timelineEntryId, timelinePath } from '../lib/pageRoutes'
import { projectOrigin, readArticleListOrigin } from '../lib/articleNavigation'

export default function ArticleReturnLink({ category, footer = false }: { category: Category; footer?: boolean }) {
  const location = useLocation()
  const className = footer ? 'article-back' : undefined
  const state: unknown = useHydrated() ? location.state : null
  const source = projectOrigin(state)
  if (source) return <Link to={projectPath(source.project.id)} state={source.state} className={className}>
    ← 返回项目案例{footer && ' · ' + source.project.title}
  </Link>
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
  const origin = readArticleListOrigin(state, category.path)
  const work = category.section === 'work'
  const back = footer ? '返回' + category.label + (work ? '' : '目录') : '← ' + category.label
  if (!origin) {
    if (work) return <Link to={category.path} className={className}>{back}</Link>
    const all = <Link to={articleListPath} className={className}>← 全部文章</Link>
    if (!footer) return all
    const near = articlePointId(location.pathname)
    return <div className="article-discovery">
      {all}
      <Link className="article-back" to={articlesPath + '?near=' + encodeURIComponent(near)}>在话题空间看 →</Link>
    </div>
  }
  const homeEntry = origin.path === '/' && getArticle(origin.articlePath)
  const list = showsArticleList(new URLSearchParams(origin.search))
  const label = homeEntry ? (startsFeaturedSeries(homeEntry) ? '返回首页' : '返回精选')
    : origin.path === articlesPath ? (work ? '返回搜索结果' : list ? '返回全部文章' : '返回话题空间') : undefined
  return <Link to={{ pathname: origin.path, search: origin.search }} state={{ articleList: origin }}
    className={className}>{label ? '← ' + label : back}</Link>
}
