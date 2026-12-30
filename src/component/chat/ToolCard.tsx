import { situations } from '../../../shared/ai/discovery'
import { studyKeyFor } from '../../../shared/ai/chapters'
import { lazy, Suspense, type ReactNode } from 'react'
import { siteResult } from '../../../shared/ai/siteTool'
import { Link } from 'react-router-dom'
import type { PortfolioMessage, Source } from '../../../shared/ai/contracts'
import { recommendationsSchema, resumeResultSchema } from '../../../shared/ai/contracts'
import { activities } from '../../../shared/ai/activities'
import { getArticleEntry } from '../../content/catalog'
import { sourceStatus, type useReadingIndex } from '../../lib/ai/readingIndex'

const SiteCard = lazy(() => import('./SiteCard'))
const labels = { overview: '公开简介', skills: '技能栈', experience: '工作经历', education: '教育经历', projects: '项目经历' }
const sourceIssues = {
  loading: '正在核对出处…',
  unknown: '这篇文章目前无法访问。',
  unavailable: '暂时无法核对出处。',
  outdated: '文章版本已更新，请重新查找。',
  missing: '未找到对应章节。',
}
const invalid = <p role="status">返回内容不符合接口约定，请重试。</p>

type ToolPart = PortfolioMessage['parts'][number]
type ToolRenderer = (part: ToolPart, pending: boolean, onReference: (article: Source) => void, index: ReturnType<typeof useReadingIndex>, onStudy: (path: string) => void) => ReactNode

// Adding a tool means adding one renderer here and its schema in shared/ai/contracts.ts.
const renderers: Record<string, ToolRenderer> = {
  'tool-exploreSite': part => {
    if (!('output' in part)) return invalid
    const result = siteResult.safeParse(part.output)
    return result.success
      ? <Suspense fallback={<p role="status">正在准备探索入口…</p>}><SiteCard result={result.data} /></Suspense>
      : invalid
  },
  'tool-showResumeSection': part => {
    if (!('output' in part)) return invalid
    const result = resumeResultSchema.safeParse(part.output)
    if (!result.success) return invalid
    const { section, profile } = result.data
    const items = section === 'overview' ? [] : profile[section]
    return <section className="ai-card" aria-label={labels[section]}>
      <strong>{profile.name} · {labels[section]}</strong>
      {section === 'overview' ? <p>{profile.intro}</p> : items.length ? <ul>{items.map(item => <li key={item}>{item}</li>)}</ul> : <p>这部分履历尚未配置，暂时无法提供具体信息。</p>}
      <div className="ai-card-links">{section === 'overview' && <Link to="/skills/">查看技能图谱 →</Link>}{profile.links.map(link => <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer">{link.label} ↗</a>)}</div>
    </section>
  },
  'tool-recommendArticles': (part, pending, onReference, index, onStudy) => {
    if (!('output' in part)) return invalid
    const result = recommendationsSchema.safeParse(part.output)
    if (!result.success) return invalid
    if (!result.data.articles.length) return null
    const [first, ...others] = result.data.articles
    const card = (article: Source) => {
      const status = sourceStatus(article, index)
      const entry = getArticleEntry(article.path)
      if (status !== 'verified') {
        const current = entry?.article
        return <div className="chat-muted" key={article.path + article.anchor}>
          <p>{sourceIssues[status]}</p>
          {status !== 'loading' && current?.status === 'published' &&
            <Link state={{ fromChat: true }} to={current.path + '/'}>从头阅读《{current.title}》</Link>}
        </div>
      }
      const work = entry?.category.section === 'work'
      const guide = article.showGuide && Object.values(situations).find(item => item.path === article.path && item.anchor === article.anchor)
      const activity = activities.find(item => item.path === article.path && article.activity?.id === item.id
        && item.anchor === article.activity.anchor && item.sections.some(key => key === article.anchor)
        && index?.anchors[article.path]?.includes(item.anchor))
      return <article className="ai-card source-card" key={article.path + article.anchor}>
        <Link state={{ fromChat: true }} to={article.path + (article.anchor ? '#' + article.anchor : '')}>{article.title} <span aria-hidden="true">→</span></Link>
        <div className="source-summary">
          {work && <small>交互作品 · </small>}
          <p>{article.heading && article.heading !== article.title ? article.heading : article.description}</p>
        </div>
        {guide && <p className="source-summary">{guide.hint}</p>}
        {article.excerpt && <details className="ai-source-excerpt" data-reading={part.toolCallId + article.path + article.anchor}>
          <summary>查看原文摘录</summary><blockquote>{article.excerpt}</blockquote>
        </details>}
        <div className="source-options">
          <button type="button" disabled={pending} onClick={() => onReference(article)}>围绕本节提问</button>
          <button type="button" disabled={pending} onClick={() => onStudy(studyKeyFor(article.path, article.anchor))}>查看学习路线</button>
        </div>
        {activity && <Link state={{ fromChat: true }} to={activity.path + '#' + activity.anchor}>
          {activity.id === 'likes' ? '查看原文中的点赞示例' : '试试 var 和 let'} →
        </Link>}
      </article>
    }
    return <div className="ai-article-list" aria-label="推荐文章">
      {card(first)}
      {others.length > 0 && <details className="source-more" data-reading={part.toolCallId}>
        <summary>另 {others.length} 篇相关文章</summary>{others.map(card)}
      </details>}
    </div>
  },
}

const ToolCard = ({ part, pending, onReference, index, onStudy }: {
  onStudy: (path: string) => void
  index: ReturnType<typeof useReadingIndex>
  part: ToolPart; pending: boolean; onReference: (article: Source) => void
}) => {
  if (!('state' in part) || !part.type.startsWith('tool-')) return null
  if (part.state === 'output-error') return <p role="status">工具执行失败，可以重试回复。</p>
  if (part.state !== 'output-available' || !('output' in part)) {
    return <p className="chat-muted" role="status">{pending ? '正在准备内容…' : '这张卡片未生成完成。'}</p>
  }
  const render = renderers[part.type]
  return render ? render(part, pending, onReference, index, onStudy) : invalid
}
export default ToolCard
