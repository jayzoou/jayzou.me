import { lazy, Suspense, type ReactNode } from 'react'
import { siteResult } from '../../../shared/ai/siteTool'
import { Link } from 'react-router-dom'
import type { PortfolioMessage } from '../../../shared/ai/contracts'
import { artifactSchema, recommendationsSchema, resumeResultSchema } from '../../../shared/ai/contracts'
import OpenDemoButton, { type OpenArtifact } from './OpenDemoButton'

const SiteCard = lazy(() => import('./SiteCard'))
const labels = { overview: '公开简介', skills: '技能栈', experience: '工作经历', education: '教育经历', projects: '项目经历' }
const invalid = <p role="status">返回内容不符合接口约定，请重试。</p>

type ToolPart = PortfolioMessage['parts'][number]
type ToolRenderer = (part: ToolPart, pending: boolean, onArtifact: (artifact: OpenArtifact) => void) => ReactNode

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
  'tool-recommendArticles': part => {
    if (!('output' in part)) return invalid
    const result = recommendationsSchema.safeParse(part.output)
    if (!result.success) return invalid
    if (!result.data.articles.length) return null
    return <div className="ai-article-list" aria-label="推荐文章">{result.data.articles.map(article => <article className="ai-card" key={article.path}>
      <Link to={`${article.path}${article.anchor ? `#${article.anchor}` : ''}`}>{article.title} <span aria-hidden="true">→</span></Link>
      <p>{article.heading && article.heading !== article.title ? article.heading : article.description}</p>
      {article.excerpt.length > 100
        ? <details className="ai-source-excerpt"><summary>查看原文摘录</summary><blockquote>{article.excerpt}</blockquote></details>
        : article.excerpt && <blockquote>{article.excerpt}</blockquote>}
    </article>)}</div>
  },
  'tool-openInteractiveDemo': (part, _pending, onArtifact) => {
    if (!('output' in part)) return invalid
    const result = artifactSchema.safeParse(part.output)
    if (!result.success) return invalid
    return <div className="ai-card"><strong>{result.data.title}</strong><p>预设 React 示例 · 可以编辑与运行</p>
      <OpenDemoButton artifact={result.data} onOpen={onArtifact} /></div>
  },
}

const ToolCard = ({ part, pending, onArtifact }: {
  part: ToolPart; pending: boolean; onArtifact: (artifact: OpenArtifact) => void
}) => {
  if (!('state' in part) || !part.type.startsWith('tool-')) return null
  if (part.state === 'output-error') return <p role="status">工具执行失败，可以重试回复。</p>
  if (part.state !== 'output-available' || !('output' in part)) {
    return <p className="chat-muted" role="status">{pending ? '正在准备内容…' : '这张卡片未生成完成。'}</p>
  }
  const render = renderers[part.type]
  return render ? render(part, pending, onArtifact) : invalid
}
export default ToolCard