import { lazy, Suspense, type ReactNode } from 'react'
import { siteResult } from '../../../shared/ai/siteTool'
import { Link } from 'react-router-dom'
import type { PortfolioMessage, Source } from '../../../shared/ai/contracts'
import { artifactSchema, recommendationsSchema, resumeResultSchema } from '../../../shared/ai/contracts'
import { activities } from '../../../shared/ai/activities'
import { publicSource, type useReadingIndex } from '../../lib/ai/readingIndex'
import { Counters } from './Shortcuts'
import OpenDemoButton, { type OpenArtifact } from './OpenDemoButton'

const SiteCard = lazy(() => import('./SiteCard'))
const labels = { overview: '公开简介', skills: '技能栈', experience: '工作经历', education: '教育经历', projects: '项目经历' }
const invalid = <p role="status">返回内容不符合接口约定，请重试。</p>

type ToolPart = PortfolioMessage['parts'][number]
type ToolRenderer = (part: ToolPart, pending: boolean, onArtifact: (artifact: OpenArtifact) => void, onReference: (article: Source) => void, index: ReturnType<typeof useReadingIndex>, onStudy: (path: string) => void) => ReactNode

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
      <div className="ai-card-links">{profile.links.map(link => <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer">{link.label} ↗</a>)}</div>
    </section>
  },
  'tool-recommendArticles': (part, pending, _onArtifact, onReference, index, onStudy) => {
    if (!('output' in part)) return invalid
    const result = recommendationsSchema.safeParse(part.output)
    if (!result.success) return invalid
    if (!result.data.articles.length) return null
    const [first, ...others] = result.data.articles
    const card = (article: Source) => {
      if (!publicSource(article, index)) return <p key={article.path} className="chat-muted">{index === undefined ? '正在核对出处…'
        : index === null ? '暂时无法核对出处。' : '文章版本已更新，请重新查找。'}</p>
      const activity = activities.find(item => item.path === article.path && article.activity?.id === item.id
        && item.anchor === article.activity.anchor && item.sections.some(key => key === article.anchor)
        && index?.anchors[article.path]?.includes(item.anchor))
      return <article className="ai-card source-card" key={article.path}>
        <Link state={{ fromChat: true }} to={article.path + (article.anchor ? '#' + article.anchor : '')}>{article.title} <span aria-hidden="true">→</span></Link>
        <p>{article.heading && article.heading !== article.title ? article.heading : article.description}</p>
        <div className="source-options">
          {article.excerpt && <details className="ai-source-excerpt" data-reading={part.toolCallId + article.path}>
            <summary>查看原文摘录</summary><blockquote>{article.excerpt}</blockquote>
          </details>}
          <button type="button" disabled={pending} onClick={() => onStudy(article.path)}>知识关联</button>
          <button type="button" disabled={pending} onClick={() => onReference(article)}>围绕它问</button>
        </div>
        {activity?.id === 'likes' && <details className="source-experiment" data-reading={part.toolCallId + '-likes'}>
          <summary>动手试试 · 两个点赞计数器</summary>
          <Counters />
        </details>}
        {activity?.id === 'loop' && <Link state={{ fromChat: true }} to={activity.path + '#' + activity.anchor}>试试 var 和 let →</Link>}
      </article>
    }
    return <div className="ai-article-list" aria-label="推荐文章">
      {card(first)}
      {others.length > 0 && <details className="source-more" data-reading={part.toolCallId}>
        <summary>另 {others.length} 篇相关文章</summary>{others.map(card)}
      </details>}
    </div>
  },
  'tool-openInteractiveDemo': (part, _pending, onArtifact) => {
    if (!('output' in part)) return invalid
    const result = artifactSchema.safeParse(part.output)
    if (!result.success) return invalid
    return <div className="ai-card"><strong>{result.data.title}</strong><p>预设 React 示例 · 可以编辑与运行</p>
      <OpenDemoButton artifact={result.data} onOpen={onArtifact} /></div>
  },
}

const ToolCard = ({ part, pending, onArtifact, onReference, index, onStudy }: {
  onStudy: (path: string) => void
  index: ReturnType<typeof useReadingIndex>
  part: ToolPart; pending: boolean; onArtifact: (artifact: OpenArtifact) => void; onReference: (article: Source) => void
}) => {
  if (!('state' in part) || !part.type.startsWith('tool-')) return null
  if (part.state === 'output-error') return <p role="status">工具执行失败，可以重试回复。</p>
  if (part.state !== 'output-available' || !('output' in part)) {
    return <p className="chat-muted" role="status">{pending ? '正在准备内容…' : '这张卡片未生成完成。'}</p>
  }
  const render = renderers[part.type]
  return render ? render(part, pending, onArtifact, onReference, index, onStudy) : invalid
}
export default ToolCard