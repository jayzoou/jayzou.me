import { ReadingIndex } from '../lib/ai/readingIndex'
import { askInArticle } from '../lib/ai/articleSelection'
import { codeLabel } from './codeLabel'
import { Copy } from 'lucide-react'
import { useScrollEdges } from '../lib/useScrollEdges'
import { Children, isValidElement, useContext, useRef, useState } from 'react'
import type { ComponentProps, ReactNode } from 'react'
import { useClipboardFeedback } from '../lib/useClipboardFeedback'

function codeText(children: ReactNode): string {
  return Children.toArray(children).map(child => {
    if (typeof child === 'string' || typeof child === 'number') return String(child)
    if (isValidElement<{ children?: ReactNode }>(child)) return codeText(child.props.children)
    return ''
  }).join('')
}

function languageName(children: ReactNode) {
  if (!isValidElement<{ className?: string }>(children)) return '代码'
  const name = children.props.className?.match(/(?:^|\s)language-([\w+#.-]+)/)?.[1]
  if (!name) return '代码'
  if (name === 'js' || name === 'javascript') return 'JavaScript'
  if (name === 'vue') return 'Vue'
  return name.toUpperCase()
}

const CodeBlock = ({ children, ...props }: ComponentProps<'pre'> & { 'data-aju'?: string }) => {
  const index = useContext(ReadingIndex)
  const { state, copy } = useClipboardFeedback()
  const label = state === 'failed' ? '复制失败，请选择代码复制' : state === 'copied' ? '✓ 已复制' : '复制代码'
  const pre = useRef<HTMLPreElement>(null)
  const { scrollable, moreBefore, moreAfter } = useScrollEdges(pre)
  const [fold, setFold] = useState(false)
  const language = useContext(codeLabel) ?? languageName(children)
  // Keep whitespace-aligned text (e.g. a directory listing) in columns.
  const wrap = language === 'TEXT' && !/\S[ \t]{2,}\S/.test(codeText(children))
  return <div className="code-block" data-wrap={wrap || undefined} data-fold={fold || undefined}>
    <div className="code-bar" data-knowledge-exclude="">
      <span>{language}</span>
      {scrollable && <span className="code-scroll" aria-hidden="true">
        {moreBefore && '← '}横滑{moreAfter && ' →'}
      </span>}
      {!wrap && (scrollable || fold) && <button type="button" className="code-fold" aria-pressed={fold}
        onClick={() => setFold(value => !value)}>{fold ? '取消折行' : '折行'}</button>}
      {props['data-aju'] && index && <button type="button" className="code-ask" aria-label="选代码问阿橘"
        onClick={event => askInArticle(pre.current, event.currentTarget)}>问代码</button>}
      <button type="button" className="code-copy" data-copy-state={state}
        onClick={() => { void copy(codeText(children).replace(/\n$/, '')) }} aria-label={label} title={label}>
        {state === 'idle' ? <><Copy size={14} aria-hidden />复制</> : state === 'copied' ? '✓ 已复制' : '复制失败'}
      </button>
    </div>
    <pre {...props} ref={pre} tabIndex={scrollable ? 0 : undefined}
      role={scrollable ? 'region' : undefined} aria-label={scrollable ? `可横向滚动的代码 · ${language}` : undefined}>{children}</pre>
    <span className="sr-only" role="status">{state !== 'idle' && label}</span>
  </div>
}

export default CodeBlock
