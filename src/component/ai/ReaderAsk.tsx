import { lazy, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MessageCircle } from 'lucide-react'
import { ReadingIndex } from '../../lib/ai/readingIndex'
import { codeEvent, mark, pick, selectedText, type Focus } from '../../lib/ai/articleSelection'
import { articleHeadingsContext } from '../articleHeadingsContext'
import Button from '../ui/Button'
import './ReaderAsk.css'

const ReaderPanel = lazy(() => import('./ReaderPanel'))

export default function ReaderAsk({ path }: { path: string }) {
  const index = useContext(ReadingIndex)
  const { activeId } = useContext(articleHeadingsContext)
  const scope = useMemo(() => index && { path, version: index.version, anchors: index.anchors[path] ?? [] }, [index, path])
  const trigger = useRef<HTMLButtonElement>(null)
  const origin = useRef<HTMLElement | null>(null)
  const [bubble, setBubble] = useState<ReturnType<typeof selectedText>>()
  const [focus, setFocus] = useState<Focus>()
  const [highlight, setHighlight] = useState<Focus>()
  const [collapsed, setCollapsed] = useState(false)

  const change = useCallback((target: Focus) => {
    setFocus(target)
    setHighlight(target)
  }, [])

  function open(target: Focus, initiator: HTMLElement) {
    origin.current = initiator
    setFocus(target)
    setHighlight(target)
    setCollapsed(false)
    setBubble(undefined)
    window.getSelection()?.removeAllRanges()
  }

  useEffect(() => {
    if (!scope) return
    const page = trigger.current?.closest('main')
    let frame = 0
    const update = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => setBubble(selectedText(scope)))
    }
    const code = (event: Event) => {
      const pre = event.target
      if (!(pre instanceof HTMLElement) || !page?.contains(pre)) return
      const picked = selectedText(scope)?.focus
      open(picked?.node === pre ? picked : pick(pre, scope), pre.parentElement?.querySelector('.code-ask') ?? pre)
    }
    const keys = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setBubble(undefined)
      if (!(event.altKey && event.key === 'Enter')) return
      const target = selectedText(scope)?.focus
      if (target) { event.preventDefault(); open(target, target.node) }
    }
    document.addEventListener('selectionchange', update)
    document.addEventListener(codeEvent, code)
    document.addEventListener('keydown', keys)
    // Scrolling with no selection never scans the article.
    const dismiss = () => setBubble(undefined)
    window.addEventListener('scroll', dismiss, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('selectionchange', update)
      document.removeEventListener(codeEvent, code)
      document.removeEventListener('keydown', keys)
      window.removeEventListener('scroll', dismiss)
      window.removeEventListener('resize', update)
    }
  }, [scope])

  useEffect(() => highlight && mark(highlight), [highlight])

  function finish(keep: boolean, source?: Focus) {
    if (!keep) setFocus(undefined)
    setCollapsed(keep)
    setHighlight(source)
    const node = source?.node ?? origin.current
    if (!node?.isConnected) return
    if (node.tabIndex < 0 && !node.hasAttribute('tabindex')) node.tabIndex = -1
    node.focus({ preventScroll: true })
    if (source) {
      for (let parent = node.parentElement; parent; parent = parent.parentElement) {
        if (parent instanceof HTMLDetailsElement) parent.open = true
      }
      node.scrollIntoView({ block: 'center', behavior: 'instant' })
    }
  }

  const rect = bubble?.rect
  return <>
    <Button ref={trigger} className="article-action reader-start" aria-label="在本文问阿橘"
      disabled={!scope?.anchors.length} title={index === null ? '无法核对原文，请刷新重试' : '在这里提问'}
      aria-expanded={!!focus && !collapsed}
      onClick={event => {
        if (!scope) return
        if (focus) { if (collapsed) setCollapsed(false); else finish(true); return }
        const node = document.getElementById(activeId || '') ?? document.getElementById(scope.anchors[0])
        if (node) open(bubble?.focus ?? pick(node, scope), event.currentTarget)
      }}>
      <MessageCircle size={15} aria-hidden /><span>问阿橘</span>
    </Button>
    {bubble && rect && rect.bottom > 0 && rect.top < window.innerHeight && createPortal(
      <button className="reader-bubble" type="button" aria-keyshortcuts="Alt+Enter"
        style={{ top: Math.max(6, Math.min(rect.bottom + 9, window.innerHeight - 53)),
          left: Math.max(6, Math.min(rect.left + rect.width / 2 - 55, window.innerWidth - 124)) }}
        onMouseDown={e => e.preventDefault()} onClick={() => open(bubble.focus, bubble.focus.node)}>
        <MessageCircle size={16} aria-hidden />问这段</button>, document.body)}
    {focus && scope && createPortal(<>
      <Suspense fallback={<div className="reader-resume" role="status">正在打开问答…</div>}>
        <ReaderPanel focus={focus} scope={scope} collapsed={collapsed} change={change} finish={finish} />
      </Suspense>
      {collapsed && <button type="button" className="reader-resume" onClick={() => {
        setCollapsed(false)
        setHighlight(focus)
      }}><MessageCircle size={17} aria-hidden />继续问阿橘</button>}
    </>, document.body)}
  </>
}
