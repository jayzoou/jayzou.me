import { lazy, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MessageCircle } from 'lucide-react'
import { ReadingIndex } from '../../lib/ai/readingIndex'
import { askEvent, mark, pick, selectedText, type Focus } from '../../lib/ai/articleSelection'
import type { Conversation } from './ReaderPanel'
import { articleHeadingsContext } from '../articleHeadingsContext'
import Button from '../ui/Button'
import './ReaderAsk.css'

const ReaderPanel = lazy(() => import('./ReaderPanel'))

export default function ReaderAsk({ path, stuck, onOpen }: { path: string; stuck: boolean; onOpen: () => void }) {
  const index = useContext(ReadingIndex)
  const { activeId, remember } = useContext(articleHeadingsContext)
  const scope = useMemo(() => index && { path, version: index.version, anchors: index.anchors[path] ?? [] }, [index, path])
  const trigger = useRef<HTMLButtonElement>(null)
  const origin = useRef<HTMLElement | null>(null)
  const [bubble, setBubble] = useState<ReturnType<typeof selectedText>>()
  const [session, setSession] = useState<Conversation>()
  const [revision, setRevision] = useState(0)
  const focus = session?.focus
  const latest = useRef<Conversation>(undefined)
  const [previous, setPrevious] = useState<Conversation>()
  const [highlight, setHighlight] = useState<Focus>()
  const [collapsed, setCollapsed] = useState(false)

  // Keep one local undo point. Changing a source never sends the old conversation.
  const change = useCallback((target: Focus, question = '', restore?: Conversation) => {
    const old = latest.current
    if (!old) setPrevious(undefined)
    if (old && (old.draft || old.messages.length)) setPrevious(old)
    const next = restore ?? { focus: target, draft: question, messages: [] }
    latest.current = next
    setSession(next)
    setRevision(n => n + 1)
    setHighlight(target)
  }, [])

  const open = useCallback((target: Focus, initiator: HTMLElement, question?: string) => {
    onOpen()
    origin.current = initiator
    if (target !== latest.current?.focus) change(target, question)
    else setHighlight(target)
    setCollapsed(false)
    setBubble(undefined)
    window.getSelection()?.removeAllRanges()
  }, [change, onOpen])

  useEffect(() => {
    if (focus || !previous) return
    const timer = window.setTimeout(() => setPrevious(undefined), 6000)
    return () => clearTimeout(timer)
  }, [focus, previous])

  function undo() {
    if (!previous) return
    setPrevious(undefined)
    change(previous.focus, '', previous)
    setCollapsed(false)
    onOpen()
  }

  useEffect(() => {
    if (!scope) return
    const page = trigger.current?.closest('main')
    let frame = 0
    const update = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => setBubble(selectedText(scope)))
    }
    const ask = (event: Event) => {
      const node = event.target
      if (!(event instanceof CustomEvent) || !(node instanceof HTMLElement) || !page?.contains(node)) return
      const picked = node.tagName === 'PRE' ? selectedText(scope)?.focus : undefined
      open(picked?.node === node ? picked : pick(node, scope), event.detail.initiator, event.detail.question)
    }
    const keys = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setBubble(undefined)
      if (!(event.altKey && event.key === 'Enter')) return
      const target = selectedText(scope)?.focus
      if (target) { event.preventDefault(); open(target, target.node) }
    }
    document.addEventListener('selectionchange', update)
    document.addEventListener(askEvent, ask)
    document.addEventListener('keydown', keys)
    // Scrolling with no selection never scans the article.
    const dismiss = () => setBubble(undefined)
    window.addEventListener('scroll', dismiss, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('selectionchange', update)
      document.removeEventListener(askEvent, ask)
      document.removeEventListener('keydown', keys)
      window.removeEventListener('scroll', dismiss)
      window.removeEventListener('resize', update)
    }
  }, [scope, open])

  useEffect(() => highlight && mark(highlight), [highlight])

  useEffect(() => {
    const toolbar = trigger.current?.closest('.article-actions')
    if (!toolbar || !focus || collapsed) return
    // Let the chosen toolbar action keep focus, including a tap on the compact directory.
    const yieldToTool = (event: Event) => {
      const target = event.target
      if (!(target instanceof Element) || trigger.current?.contains(target)) return
      if (target.closest('.article-action, .back-to-top')) {
        setCollapsed(true)
        setHighlight(undefined)
      }
    }
    toolbar.addEventListener('click', yieldToTool)
    return () => toolbar.removeEventListener('click', yieldToTool)
  }, [collapsed, focus])

  function finish(keep: boolean, source?: Focus) {
    if (!keep) {
      const last = latest.current
      setPrevious(last && (last.draft || last.messages.length) ? last : undefined)
      latest.current = undefined
      setSession(undefined)
    }
    setCollapsed(keep)
    setHighlight(source)
    const node = source?.node ?? origin.current
    if (!node?.isConnected) return
    if (node.tabIndex < 0 && !node.hasAttribute('tabindex')) node.tabIndex = -1
    node.focus({ preventScroll: true })
    if (source) {
      remember()
      for (let parent = node.parentElement; parent; parent = parent.parentElement) {
        if (parent instanceof HTMLDetailsElement) parent.open = true
      }
      node.scrollIntoView({ block: 'center', behavior: 'instant' })
    }
  }

  const rect = bubble?.rect
  const askHere = stuck && rect && rect.bottom + 64 > window.innerHeight
  const resumeHere = collapsed && stuck
  const bubbleTop = rect && (rect.bottom + 59 > window.innerHeight ? rect.top - 53 : rect.bottom + 9)
  return <>
    <Button ref={trigger} className="article-action reader-start" aria-label={askHere ? '问这段' : resumeHere ? '继续问阿橘' : '在本文问阿橘'}
      data-resume={askHere || resumeHere || undefined}
      onMouseDown={event => { if (askHere) event.preventDefault() }}
      disabled={!scope?.anchors.length} title={index === null ? '无法核对原文，请刷新重试' : '在这里提问'}
      aria-expanded={!!focus && !collapsed}
      onClick={event => {
        if (!scope) return
        if (askHere && bubble) return open(bubble.focus, bubble.focus.node)
        if (focus) {
          if (collapsed) open(focus, event.currentTarget)
          else finish(true)
          return
        }
        const node = document.getElementById(activeId || '') ?? document.getElementById(scope.anchors[0])
        if (node) open(bubble?.focus ?? pick(node, scope), event.currentTarget)
      }}>
      <MessageCircle size={15} aria-hidden /><span>{askHere ? '问这段' : resumeHere ? '继续问' : '问阿橘'}</span>
    </Button>
    {!askHere && bubble && rect && rect.bottom > 0 && rect.top < window.innerHeight && createPortal(
      <button className="reader-bubble" type="button" aria-keyshortcuts="Alt+Enter"
        style={{ top: Math.max(6, Math.min(bubbleTop ?? 0, window.innerHeight - 50)),
          left: Math.max(6, Math.min(rect.left + rect.width / 2 - 55, window.innerWidth - 116)) }}
        onMouseDown={e => e.preventDefault()} onClick={() => open(bubble.focus, bubble.focus.node)}>
        <MessageCircle size={16} aria-hidden />问这段</button>, document.body)}
    {!focus && previous && createPortal(<button type="button" className="reader-resume" onClick={undo}>撤销关闭</button>, document.body)}
    {session && scope && createPortal(<>
      <Suspense fallback={<div className="reader-resume" role="status">正在打开问答…</div>}>
        <ReaderPanel session={session} revision={revision} latest={latest} undo={previous ? undo : undefined}
          scope={scope} collapsed={collapsed} change={change} finish={finish} />
      </Suspense>
      {collapsed && !stuck && <button type="button" className="reader-resume" onClick={() => {
        onOpen()
        setCollapsed(false)
        setHighlight(session.focus)
      }}><MessageCircle size={17} aria-hidden />继续问阿橘</button>}
    </>, document.body)}
  </>
}
