import { useEffect, useRef, type MouseEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

export function expandChapter(target: Element) {
  let group = target.closest<HTMLDetailsElement>('details[data-chapters]')
  while (group) {
    group.open = true
    group = group.parentElement?.closest<HTMLDetailsElement>('details[data-chapters]') ?? null
  }
}

export function useChapterJump() {
  const { state } = useLocation()
  const navigate = useNavigate()

  const scrollFrame = useRef<number>(0)
  const clearArrival = useRef<() => void>(undefined)
  useEffect(() => () => {
    clearArrival.current?.()
    if (!scrollFrame.current) return
    cancelAnimationFrame(scrollFrame.current)
    delete document.documentElement.dataset.shortAnchorScroll
  }, [])

  return (event: MouseEvent<HTMLAnchorElement>, id: string, beforeJump?: () => void) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
    const target = document.getElementById(id)
    if (!target) return
    event.preventDefault()
    beforeJump?.()
    expandChapter(target)
    const hash = event.currentTarget.hash
    if (Math.abs(target.getBoundingClientRect().top) < window.innerHeight * 1.5 && location.hash !== hash) {
      document.documentElement.dataset.shortAnchorScroll = 'true'
      cancelAnimationFrame(scrollFrame.current)
      scrollFrame.current = requestAnimationFrame(() => {
        delete document.documentElement.dataset.shortAnchorScroll
        scrollFrame.current = 0
      })
    }
    target.tabIndex = -1
    target.focus({ preventScroll: true })
    // Lessons can update the reading mode in the address bar without a router navigation.
    if (location.hash === hash) target.scrollIntoView()
    else void navigate({ hash, search: location.search }, { state })
    // A router push doesn't reliably update :target. Mark only a deliberate jump.
    clearArrival.current?.()
    const timer = window.setTimeout(() => {
      if (document.activeElement === target) target.dataset.arrived = ''
    }, document.documentElement.dataset.shortAnchorScroll && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 260 : 0)
    const clear = () => {
      clearTimeout(timer)
      delete target.dataset.arrived
      target.removeEventListener('blur', clear)
    }
    clearArrival.current = clear
    target.addEventListener('blur', clear)
  }
}
