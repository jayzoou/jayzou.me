import { Check, Link2, AlertCircle, Ellipsis, ArrowUpRight } from 'lucide-react'
import { askInArticle } from '../lib/ai/articleSelection'
import { askPath } from '../lib/pageRoutes'
import { useLocation, useNavigate } from 'react-router-dom'
import { type ComponentProps, useContext, useEffect, useRef, useState } from 'react'
import { ReadingIndex } from '../lib/ai/readingIndex'
import { useClipboardFeedback } from '../lib/useClipboardFeedback'
import { headingLinkSearch } from './articleHeadingsContext'

// Avoid text nodes in the tools so the TOC and exported headings stay clean.
// Give every action the same explicit tab order. WebKit may otherwise move
// focus from the trigger to <main> and dismiss the menu before the click.
function AnchorButton({ id }: { id: string }) {
  const navigate = useNavigate()
  const path = useLocation().pathname.replace(/\/?$/, '/')
  const index = useContext(ReadingIndex)
  const search = useContext(headingLinkSearch)
  const { state, copy } = useClipboardFeedback()
  const trigger = useRef<HTMLButtonElement>(null)
  const [manual, setManual] = useState('')
  const [placement, setPlacement] = useState<'above' | 'below' | null>(null)
  useEffect(() => {
    if (state !== 'copied' || !trigger.current?.getClientRects().length) return
    setPlacement(null)
    trigger.current?.focus({ preventScroll: true })
  }, [state])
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
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
      setPlacement(null)
      setManual('')
    }
  }} onKeyDown={event => {
    if (event.key === 'Escape' && (placement || manual)) {
      if (placement) trigger.current?.focus({ preventScroll: true })
      else event.currentTarget.querySelector<HTMLButtonElement>('.heading-copy')?.focus({ preventScroll: true })
      setPlacement(null)
      setManual('')
    }
  }}>
    <button ref={trigger} type="button" tabIndex={0} className="heading-anchor heading-more" aria-label={state === 'copied' ? label : '章节操作'}
      data-copy-state={state}
      aria-expanded={!!placement} onClick={event => {
        const rect = event.currentTarget.getBoundingClientRect()
        setPlacement(placement ? null : window.innerHeight - rect.bottom < 175 && rect.top > 175 ? 'above' : 'below')
      }}>{state === 'copied' ? <Check size={18} aria-hidden /> : <Ellipsis size={18} aria-hidden />}</button>
    <span className="heading-options" data-placement={placement}>
      <button type="button" tabIndex={0} className="heading-anchor heading-copy" data-copy-state={state} aria-label={label} title={label}
        onClick={() => {
          const href = `${window.location.origin}${window.location.pathname}${search}#${id}`
          setManual(href)
          void copy(href)
        }}><Icon size={17} aria-hidden /></button>
      {state === 'failed' && manual && <input className="heading-manual" readOnly aria-label="手动复制章节链接"
        value={manual} onFocus={event => event.currentTarget.select()} onBlur={() => setManual('')} />}
      {index?.anchors[path]?.includes(id) && <>
        <button type="button" tabIndex={0} className="heading-anchor heading-ask" aria-label="问本节" title="在本文问阿橘"
          onClick={event => {
            askInArticle(document.getElementById(id), (placement && trigger.current) || event.currentTarget)
            setPlacement(null)
          }} />
        <button type="button" tabIndex={0} className="heading-anchor heading-independent" aria-label="带着这一节问阿橘，去独立对话" title="带整节去独立对话"
        onClick={event => {
          const heading = event.currentTarget.closest('h2, h3')?.textContent
          void navigate(askPath, { state: { askSection: { path, anchor: id, version: index.version }, heading } })
        }}><ArrowUpRight size={16} aria-hidden /></button>
      </>}
    </span>
  </span>
}

export function Heading2({ id, children, ...props }: ComponentProps<'h2'>) {
  return <h2 id={id} {...props}><span>{children}</span>{id && <AnchorButton id={id} />}</h2>
}

export function Heading3({ id, children, ...props }: ComponentProps<'h3'>) {
  return <h3 id={id} {...props}><span>{children}</span>{id && <AnchorButton id={id} />}</h3>
}
