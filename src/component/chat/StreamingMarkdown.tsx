import { useEffect } from 'react'
import type { ChatTrace } from '../../lib/ai/chatTrace'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import { Link } from 'react-router-dom'
import CodeBlock from '../CodeBlock'
import { categories, getArticle } from '../../content/catalog'

function isPublicPath(href: string) {
  if (!/^\/(?!\/)[\w/-]*(?:#[\w-]+)?$/.test(href)) return false
  const path = href.split('#')[0].replace(/\/$/, '')
  return ['', '/posts', '/skills', '/projects'].includes(path) ||
    categories.some(category => category.path === path) || getArticle(path)?.status === 'published'
}

const StreamingMarkdown = ({ text, trace, questionId, final }: {
  text: string; trace?: ChatTrace; questionId?: string; final?: boolean
}) => {
  useEffect(() => {
    if (questionId && text) trace?.committed(questionId, !!final)
  }, [trace, questionId, text, final])
  return <div className="prose chat-markdown">
  <Markdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]} skipHtml components={{
    pre: CodeBlock,
    img: ({ alt }) => alt ? <span>{alt}</span> : null,
    a: ({ href, children }) => href && isPublicPath(href)
      ? <Link to={href}>{children}</Link>
      : <>{children}</>,
  }}>{text}</Markdown>
</div>
}

export default StreamingMarkdown
