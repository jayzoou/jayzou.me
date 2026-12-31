import Button from '../ui/Button'
import { useContext, useEffect, useMemo, useState, type MouseEvent } from 'react'
import { useChat } from '@ai-sdk/react'
import { Link } from 'react-router-dom'
import { createChatTransport, messageSchemas } from '../../lib/ai/client'
import { normalizeRoute } from '../../lib/pageRoutes'
import { insightSchema } from '../../../shared/ai/contracts'
import type { Insight, PortfolioMessage } from '../../../shared/ai/contracts'
import { articleHeadingsContext } from '../articleHeadingsContext'
import Mindmap from './Mindmap'

const ArticleInsight = ({ articlePath, cachedInsight, onComplete, onJump }: {
  articlePath: string; cachedInsight?: Insight; onComplete: (insight: Insight) => void
  onJump: (event: MouseEvent<HTMLAnchorElement>, id: string) => void
}) => {
  const transport = useMemo(() => createChatTransport('/api/articles/insights', { articlePath }), [articlePath])
  const { messages, sendMessage, stop, status, error, clearError, setMessages } = useChat<PortfolioMessage>({ transport, ...messageSchemas })
  const { headings } = useContext(articleHeadingsContext)
  const [showMindmap, setShowMindmap] = useState(false)
  const [needsRequest] = useState(!cachedInsight)
  useEffect(() => {
    if (needsRequest) void sendMessage({ text: '生成文章导读' })
    return () => { void stop() }
  }, [needsRequest, sendMessage, stop])
  const part = messages.flatMap(message => message.parts).reverse().find(item => item.type === 'data-insight')
  const reading = messages.flatMap(message => message.parts).find(item => item.type === 'data-reading')
  const parsed = useMemo(() => part?.type === 'data-insight' ? insightSchema.safeParse(part.data) : null, [part])
  const result = parsed?.success ? parsed.data : undefined
  const insight = cachedInsight ?? result
  const busy = status === 'submitted' || status === 'streaming'
  useEffect(() => {
    if (!cachedInsight && result && status === 'ready') onComplete(result)
  }, [cachedInsight, onComplete, result, status])
  return <div className="article-insight">
    <p className="chat-muted">根据文章内容整理的阅读导读，请结合原文核对。</p>
    {busy && <p role="status">正在提取要点与章节结构… <Button onClick={() => { void stop() }}>停止导读</Button></p>}
    {error && <p role="alert">导读暂时不可用，请确认 API 服务和知识库已准备好。</p>}
    {reading && <>
      <p role="status">AI 暂停生成，先从原文章节开始阅读。</p>
      {reading.data[0]?.description && <p>{reading.data[0].description}</p>}
      <ul>{reading.data.map(({ title, heading, anchor }, index) =>
        <li key={index}><a href={anchor ? '#' + anchor : articlePath} onClick={event => anchor && onJump(event, anchor)}>
          {headings.find(item => item.id === anchor)?.text || heading || title}</a></li>)}</ul>
    </>}
    {!busy && !insight && !reading && <Button onClick={() => { clearError(); setMessages([]); void sendMessage({ text: '重新生成文章导读' }) }}>重试导读</Button>}
    {insight && <>
      <h2>阅读要点</h2>
      <ol className="insight-points">{insight.points.map((point, index) => <li key={index}>{point}</li>)}</ol>
      {insight.sources.length > 0 && <nav className="insight-sources" aria-label="原文章节">
        <strong>原文章节</strong>
        <ul>{insight.sources.map((source, index) => {
          const sameArticle = normalizeRoute(articlePath) === normalizeRoute(source.path)
          const label = sameArticle ? headings.find(heading => heading.id === source.anchor)?.text || source.title : source.title
          const fragment = source.anchor ? `#${source.anchor}` : ''
          const anchor = source.anchor
          return <li key={index}>{sameArticle && anchor
            ? <a href={fragment} onClick={event => onJump(event, anchor)}>{label}</a>
            : <Link to={source.path + fragment}>{label}</Link>}</li>
        })}</ul>
      </nav>}
      <details className="insight-mindmap" onToggle={event => {
        if (event.currentTarget.open) setShowMindmap(true)
      }}>
        <summary>查看章节脑图</summary>
        {showMindmap && <Mindmap nodes={insight.nodes} />}
      </details>
    </>}
  </div>
}
export default ArticleInsight
