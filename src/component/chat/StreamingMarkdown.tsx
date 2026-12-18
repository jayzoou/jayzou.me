import type { Source } from '../../../shared/ai/contracts'
import { Children, type ReactNode, useEffect } from 'react'
import type { ChatTrace } from '../../lib/ai/chatTrace'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import 'katex/dist/katex.min.css'
import rehypeKatex from 'rehype-katex'
import { Link } from 'react-router-dom'
import CodeBlock from '../CodeBlock'
import { categories } from '../../content/catalog'

function isPublicPath(href: string) {
  if (!/^\/(?!\/)[\w/-]*$/.test(href)) return false
  const path = href.split('#')[0].replace(/\/$/, '')
  return ['', '/posts', '/skills', '/projects'].includes(path) ||
    categories.some(category => category.path === path)
}

// A numbered reference is resolved only against this reply's verified evidence.
// Require lexical support in the adjacent sentence. This is not a semantic proof.
function references(children: ReactNode, sources: (Source | undefined)[]) {
  return Children.map(children, child => {
    if (typeof child !== 'string') return child
    const parts = child.split(/(【[0-9]+】)/)
    return parts.map((value, i) => {
      if (i % 2 === 0) return value
      const source = sources[Number(value.slice(1, -1)) - 1]
      if (!source) return null
      const claim = parts[i - 1]?.trim().replace(/[。！？.!]+$/, '').split(/[。！？]/).at(-1) ?? ''
      const keywords = claim.toLowerCase().match(/[a-z_$][\w$]+|[\p{Script=Han}]{2,}/gu) ?? []
      const passage = source.excerpt.toLowerCase()
      if (!keywords.some(word => /^[a-z_$]/.test(word) ? passage.includes(word)
        : [...word].some((_, j) => j > 0 && passage.includes(word.slice(j - 1, j + 1))))) return null
      return <Link key={i} className="citation" state={{ fromChat: true }}
        to={source.path + (source.anchor ? '#' + source.anchor : '')} title={source.heading}
        aria-label={'出处 ' + value + ' ' + source.title}>{value}</Link>
    })
  })
}

const StreamingMarkdown = ({ text, trace, questionId, part, final, evidence }: {
  evidence?: (Source | undefined)[]
  text: string; trace?: ChatTrace; questionId?: string; part?: number; final?: boolean
}) => {
  useEffect(() => {
    if (questionId && text) trace?.committed(questionId, !!final, part, text.length)
  }, [trace, questionId, text, part, final])
  return <div className="prose chat-markdown">
  <Markdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]} skipHtml components={{
    pre: CodeBlock,
    p: ({ children }) => <p>{evidence && final ? references(children, evidence) : children}</p>,
    li: ({ children }) => <li>{evidence && final ? references(children, evidence) : children}</li>,
    img: ({ alt }) => alt ? <span>{alt}</span> : null,
    a: ({ href, children }) => !evidence && href && isPublicPath(href)
      ? <Link to={href}>{children}</Link>
      : <>{children}</>,
  }}>{text}</Markdown>
</div>
}

export default StreamingMarkdown
