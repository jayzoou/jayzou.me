import { useEffect, type RefObject } from 'react'

// Mobile browsers can pan the visual viewport without resizing the layout viewport.
export function useKeyboardViewport(ref: RefObject<HTMLElement | null>, selector?: string) {
  useEffect(() => {
    const viewport = window.visualViewport
    const host = selector ? ref.current?.closest<HTMLElement>(selector) : ref.current
    if (!viewport || !host) return
    const clear = () => {
      delete host.dataset.keyboard
      host.style.removeProperty('--keyboard-height')
      host.style.removeProperty('--keyboard-top')
      host.style.removeProperty('--keyboard-inset')
    }
    const sync = () => {
      if (viewport.scale !== 1 || viewport.height >= window.innerHeight - 100 || !host.contains(document.activeElement)) {
        clear()
        return
      }
      host.style.setProperty('--keyboard-height', viewport.height + 'px')
      host.style.setProperty('--keyboard-top', viewport.offsetTop + 'px')
      host.style.setProperty('--keyboard-inset', Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) + 'px')
      host.dataset.keyboard = 'open'
    }
    sync()
    viewport.addEventListener('resize', sync)
    viewport.addEventListener('scroll', sync)
    document.addEventListener('focusin', sync)
    return () => {
      viewport.removeEventListener('resize', sync)
      viewport.removeEventListener('scroll', sync)
      document.removeEventListener('focusin', sync)
      clear()
    }
  }, [ref, selector])
}
