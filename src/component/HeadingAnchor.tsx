import { Check, Link2, AlertCircle } from 'lucide-react'
import { askPath } from '../lib/pageRoutes'
import { useLocation, useNavigate } from 'react-router-dom'
import { type ComponentProps, useContext } from 'react'
import { ReadingIndex } from '../lib/ai/readingIndex'
import { useClipboardFeedback } from '../lib/useClipboardFeedback'
import { headingLinkSearch } from './articleHeadingsContext'

// Avoid text nodes in the tools so the TOC and exported headings stay clean.
function AnchorButton({ id }: { id: string }) {
  const navigate = useNavigate()
  const path = useLocation().pathname.replace(/\/?$/, '/')
  const index = useContext(ReadingIndex)
  const search = useContext(headingLinkSearch)
  const { state, copy } = useClipboardFeedback()
  const label = state === 'copied' ? '✓ 已复制章节链接' : state === 'failed' ? '复制章节链接失败' : '复制章节链接'
  const Icon = state === 'copied' ? Check : state === 'failed' ? AlertCircle : Link2
  return <span className="heading-tools">
    <button type="button" className="heading-anchor" data-copy-state={state} aria-label={label} title={label}
      onClick={() => { void copy(`${window.location.origin}${window.location.pathname}${search}#${id}`) }}><Icon size={17} aria-hidden /></button>
    {index?.anchors[path]?.includes(id) && <button type="button" className="heading-anchor heading-ask" aria-label="带着这一节问阿橘" title="带着这一节问阿橘"
      onClick={event => {
        const heading = event.currentTarget.closest('h2, h3')?.textContent
        void navigate(askPath, { state: { askSection: { path, anchor: id, version: index.version }, heading } })
      }} />}
  </span>
}

export function Heading2({ id, children, ...props }: ComponentProps<'h2'>) {
  return <h2 id={id} {...props}><span>{children}</span>{id && <AnchorButton id={id} />}</h2>
}

export function Heading3({ id, children, ...props }: ComponentProps<'h3'>) {
  return <h3 id={id} {...props}><span>{children}</span>{id && <AnchorButton id={id} />}</h3>
}
