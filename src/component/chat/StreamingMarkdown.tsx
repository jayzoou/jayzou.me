import type { Source } from '../../../shared/ai/contracts'
import { Children, createContext, type ReactNode, useContext, useEffect, useRef } from 'react'
import type { ChatTrace } from '../../lib/ai/chatTrace'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import 'katex/dist/katex.min.css'
import rehypeKatex from 'rehype-katex'
import { Link } from 'react-router-dom'
import CodeBlock from '../CodeBlock'
import { categories } from '../../content/catalog'
import { assistantProjects, projectCases, projectPath } from '../../content/projects'

// Keep the links in earlier replies usable after the recommendations change.
const projectLinks = new Set([...assistantProjects, ...projectCases].map(project => projectPath(project.id)))

function isPublicPath(href: string) {
  if (projectLinks.has(href)) return true
  if (!/^\/(?!\/)[\w/-]*$/.test(href)) return false
  const path = href.split('#')[0].replace(/\/$/, '')
  return ['', '/posts', '/skills', '/projects'].includes(path) ||
    categories.some(category => category.path === path)
}

type VerifiedLinks = { to: string; heading: string }[]
// A numbered reference is resolved only against this reply's verified evidence.
// Require lexical support in the adjacent sentence. This is not a semantic proof.
function references(children: ReactNode, sources: (Source | undefined)[], reveal?: (source: Source) => void, links?: VerifiedLinks) {
  return Children.map(children, child => {
    if (typeof child !== 'string') return child
    const parts = child.split(/(【[0-9]+】)/)
    return parts.map((value, i) => {
      if (i % 2 === 0) return value
      const slot = Number(value.slice(1, -1)) - 1
      // Direct comparisons pair each claim with a server-selected, version-checked quote.
      if (links) {
        const link = links[slot]
        return link ? <Link key={i} className="citation" data-cite={slot + 1} state={{ fromChat: true }} to={link.to}
          aria-label={'出处 ' + value + ' ' + link.heading}>{value}</Link> : null
      }
      const source = sources[slot]
      if (!source) return null
      // Adjacent evidence numbers can support the same sentence.
      let previous = i - 1
      while (reveal && previous > 0 && !parts[previous]?.trim()) previous -= 2
      const claim = parts[previous]?.trim().replace(/[。！？.!]+$/, '').split(/[。！？]/).at(-1) ?? ''
      const keywords = claim.toLowerCase().match(/[a-z_$][\w$]+|[\p{Script=Han}]{2,}/gu) ?? []
      const passage = source.excerpt.toLowerCase()
      if (!keywords.some(word => /^[a-z_$]/.test(word) ? passage.includes(word)
        : [...word].some((_, j) => j > 0 && passage.includes(word.slice(j - 1, j + 1))))) return null
      if (reveal) return <button type="button" key={i} className="citation" onClick={() => reveal(source)}
        aria-label={'出处 ' + value + ' ' + source.heading}>{value}</button>
      return <Link key={i} className="citation" data-cite={slot + 1} state={{ fromChat: true }}
        to={source.path + (source.anchor ? '#' + source.anchor : '')} title={source.heading}
        aria-label={'出处 ' + value + ' ' + source.title}>{value}</Link>
    })
  })
}

// Keep the same anchor between pointer down and click as the reply finishes.
function PublicLink({ href, children }: { href?: string; children?: ReactNode }) {
  return href && isPublicPath(href) ? <Link to={href}>{children}</Link> : <>{children}</>
}

type Citations = {
  links?: VerifiedLinks
  reveal?: (source: Source) => void
  evidence?: (Source | undefined)[]
}

// Blurring the composer rerenders the workspace between pointerdown and click.
// Keep the Markdown component types stable so the clicked node stays mounted.
const CitationContext = createContext<Citations>({})
function CitedParagraph({ children }: { children?: ReactNode }) {
  const { evidence, reveal, links } = useContext(CitationContext)
  return <p>{references(children, evidence ?? [], reveal, links)}</p>
}
function CitedItem({ children }: { children?: ReactNode }) {
  const { evidence, reveal } = useContext(CitationContext)
  return <li>{references(children, evidence ?? [], reveal)}</li>
}

const StreamingMarkdown = ({ text, trace, questionId, part, final, evidence, reveal, links }: Citations & {
  text: string; trace?: ChatTrace; questionId?: string; part?: number; final?: boolean
}) => {
  const body = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!final || !trace || !questionId || !body.current) return
    const visible = body.current.querySelectorAll<HTMLAnchorElement>('a[data-cite]')
    trace.cited(questionId, part ?? 0, Array.from(visible, link => Number(link.dataset.cite)))
  }, [trace, questionId, part, final, text, evidence, links])
  useEffect(() => {
    if (questionId && text) trace?.committed(questionId, !!final, part, text.length)
  }, [trace, questionId, text, part, final])
  return <div className="prose chat-markdown" ref={body}>
    <CitationContext value={{ evidence, links, reveal }}>
      <Markdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]} skipHtml components={{
        pre: CodeBlock,
        p: (evidence || links) && final ? CitedParagraph : 'p',
        li: evidence && final ? CitedItem : 'li',
        img: ({ alt }) => alt ? <span>{alt}</span> : null,
        a: evidence ? ({ children }) => <>{children}</> : PublicLink,
      }}>{text}</Markdown>
    </CitationContext>
  </div>
}

export default StreamingMarkdown
