import { useEffect, useRef, useState, type RefObject } from 'react'
import { isPrivateChat } from './chatPrivacy'

// Only keep layout state for SPA back navigation, never message text or a pending request.
export type ChatPosition = { question: string; top: number; expanded: string[] }
let reading: ChatPosition | undefined

function capture(el: HTMLElement, question: string): ChatPosition {
  const open = el.querySelectorAll<HTMLDetailsElement>('details[data-reading][open]')
  return { question, top: el.scrollTop, expanded: Array.from(open, item => item.dataset.reading ?? '') }
}

export function useChatFollow(log: RefObject<HTMLDivElement | null>, question?: string) {
  const [showLatest, setShowLatest] = useState(false)
  const mode = useRef<'question' | 'paused' | 'latest'>('question')
  const expected = useRef(0)
  const undoPosition = useRef<ChatPosition | undefined>(undefined)
  const restored = useRef<number | undefined>(undefined)

  useEffect(() => {
    const el = log.current
    if (!el || !question) return
    mode.current = 'question'
    restored.current = undefined
    const position = undoPosition.current ?? (isPrivateChat() ? undefined : reading)
    undoPosition.current = undefined
    if (position?.question === question) {
      for (const item of el.querySelectorAll<HTMLDetailsElement>('details[data-reading]')) {
        if (position.expanded.includes(item.dataset.reading ?? '')) item.open = true
      }
      restored.current = position.top
      mode.current = 'paused'
    }
    reading = undefined
    const turn = el.querySelector<HTMLElement>('[data-chat-turn]:last-of-type')
    const align = () => {
      if (restored.current !== undefined) el.scrollTop = restored.current
      else if (mode.current === 'latest') el.scrollTop = el.scrollHeight
      else if (mode.current === 'question' && turn) {
        // Never scroll past the start of this question when late cards arrive.
        el.scrollTop += turn.getBoundingClientRect().top - el.getBoundingClientRect().top - 12
      }
      expected.current = el.scrollTop
      setShowLatest(el.scrollHeight - el.scrollTop - el.clientHeight > 32)
    }
    align()
    // Updating scroll position during ResizeObserver delivery can force another
    // layout in WebKit as the placeholder is replaced by a streaming reply.
    let frame = 0
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(align)
    })
    observer.observe(el)
    if (turn) observer.observe(turn)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [question, log])

  useEffect(() => {
    const el = log.current
    if (!el || !question) return
    function save(event: MouseEvent) {
      if (!(event.target instanceof Element)) return
      // An intentional expansion should not snap back to the question on resize.
      if (event.target.closest('summary, button')) {
        restored.current = undefined
        mode.current = 'paused'
      }
      if (!event.target.closest('a')) return
      if (!el || !question || isPrivateChat()) { reading = undefined; return }
      reading = capture(el, question)
    }
    el.addEventListener('click', save, true)
    return () => el.removeEventListener('click', save, true)
  }, [question, log])

  const resumeFollow = () => {
    mode.current = 'question'
    restored.current = undefined
    reading = undefined
    setShowLatest(false)
  }
  const scrollToLatest = () => {
    resumeFollow()
    mode.current = 'latest'
    if (log.current) {
      log.current.scrollTop = log.current.scrollHeight
      expected.current = log.current.scrollTop
    }
  }
  const onScroll = () => {
    const el = log.current
    if (!el || Math.abs(el.scrollTop - expected.current) < 1) return
    restored.current = undefined
    const remaining = el.scrollHeight - el.scrollTop - el.clientHeight
    mode.current = remaining <= 2 ? 'latest' : 'paused'
    expected.current = el.scrollTop
    setShowLatest(remaining > 32)
  }
  const getPosition = () => log.current && question ? capture(log.current, question) : undefined
  const restorePosition = (position?: ChatPosition) => { undoPosition.current = position }
  return { showLatest, scrollToLatest, resumeFollow, onScroll, getPosition, restorePosition }
}
