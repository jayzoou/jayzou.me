import { useLayoutEffect, useRef } from 'react'

function center(element: Element) {
  const box = element.getBoundingClientRect()
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
}

export function useCategoryIndicator(active: string) {
  const indicator = useRef<HTMLSpanElement>(null)
  const previousLink = useRef<HTMLAnchorElement>(null)
  const start = useRef<ReturnType<typeof center> | null>(null)

  function rememberPosition() {
    // A second selection can interrupt the previous slide.
    start.current = indicator.current && center(indicator.current)
  }

  useLayoutEffect(() => {
    const line = indicator.current
    const origin = start.current
    start.current = null
    if (!line || matchMedia('(prefers-reduced-motion: reduce)').matches) return

    // Category routes remount the navigation. Measure the old link in the new row.
    const previous = previousLink.current
    const target = line.parentElement
    const from = origin ?? (previous && center(previous))
    if (!from || !target) return
    const end = center(origin ? line : target)
    // Keep the same motion on phones in portrait and landscape.
    const mobile = matchMedia('(max-width: 640px), (hover: none) and (pointer: coarse)').matches
    if (mobile || Math.abs(from.y - end.y) > target.offsetHeight / 2) {
      const fade = line.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 140, easing: 'ease-out', fill: 'forwards',
      })
      return () => fade.cancel()
    }

    const dx = from.x - end.x
    const distance = Math.abs(dx)
    if (distance < 1) return
    const animation = line.animate([
      { transform: `translateX(${dx}px)` },
      { transform: 'translateX(0)' },
    ], { duration: Math.min(340, 210 + distance * .25), easing: 'cubic-bezier(.22,.75,.3,1)', fill: 'forwards' })
    return () => animation.cancel()
  }, [active])

  return { indicator, rememberPosition, previousLink }
}
