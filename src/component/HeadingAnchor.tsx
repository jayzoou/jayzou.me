import { Check, Link2, AlertCircle, Ellipsis } from 'lucide-react'
import { askPath } from '../lib/pageRoutes'
import { useLocation, useNavigate } from 'react-router-dom'
import { type ComponentProps, useContext, useEffect, useRef, useState } from 'react'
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
  const trigger = useRef<HTMLButtonElement>(null)
  const [placement, setPlacement] = useState<'above' | 'below' | null>(null)
  useEffect(() => {
    if (!placement) return
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !trigger.current?.parentElement?.contains(event.target)) setPlacement(null)
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [placement])
  const label = state === 'copied' ? '✓ 已复制章节链接' : state === 'failed' ? '复制章节链接失败' : '复制章节链接'
  const Icon = state === 'copied' ? Check : state === 'failed' ? AlertCircle : Link2
  return <span className="heading-tools" onBlur={event => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setPlacement(null)
  }} onKeyDown={event => {
    if (event.key === 'Escape' && placement) {
      setPlacement(null)
      trigger.current?.focus()
    }
  }}>
    <button ref={trigger} type="button" className="heading-anchor heading-more" aria-label="章节操作"
      aria-expanded={!!placement} onClick={event => {
        const rect = event.currentTarget.getBoundingClientRect()
        setPlacement(placement ? null : window.innerHeight - rect.bottom < 130 ? 'above' : 'below')
      }}><Ellipsis size={18} aria-hidden /></button>
    <span className="heading-options" data-placement={placement}>
      <button type="button" className="heading-anchor heading-copy" data-copy-state={state} aria-label={label} title={label}
        onClick={() => { void copy(`${window.location.origin}${window.location.pathname}${search}#${id}`) }}><Icon size={17} aria-hidden /></button>
      {index?.anchors[path]?.includes(id) && <button type="button" className="heading-anchor heading-ask" aria-label="带着这一节问阿橘" title="带着这一节问阿橘"
        onClick={event => {
          const heading = event.currentTarget.closest('h2, h3')?.textContent
          void navigate(askPath, { state: { askSection: { path, anchor: id, version: index.version }, heading } })
        }} />}
    </span>
  </span>
}

export function Heading2({ id, children, ...props }: ComponentProps<'h2'>) {
  return <h2 id={id} {...props}><span>{children}</span>{id && <AnchorButton id={id} />}</h2>
}

export function Heading3({ id, children, ...props }: ComponentProps<'h3'>) {
  return <h3 id={id} {...props}><span>{children}</span>{id && <AnchorButton id={id} />}</h3>
}
