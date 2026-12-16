import { useEffect, useRef } from 'react'
import type { Target } from '../../lib/explore/targets'
import styles from './Explore.module.css'

export default function ExploreOverlay({ target, number, select, tracePointer = true }: {
  target: Pick<Target, 'element'> & { label: string }; number: number; select?: () => void; tracePointer?: boolean
}) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const mark = box.current
    if (!mark) return
    const { element } = target
    let frame = 0
    let pointer: { x: number; y: number } | undefined
    function update() {
      frame = 0
      if (!mark) return
      const r = element.getBoundingClientRect()
      mark.style.left = r.left + 'px'
      mark.style.top = r.top + 'px'
      mark.style.width = r.width + 'px'
      mark.style.height = r.height + 'px'
      const line = mark.querySelector('line')
      if (line && pointer) {
        line.setAttribute('x2', String(pointer.x - r.left))
        line.setAttribute('y2', String(pointer.y - r.top))
      }
    }
    function measure() {
      if (!frame) frame = requestAnimationFrame(update)
    }
    const resize = new ResizeObserver(measure)
    resize.observe(element)
    resize.observe(document.body)
    const visibility = new IntersectionObserver(([entry]) => {
      mark.hidden = !entry.isIntersecting
      if (entry.isIntersecting) measure()
    })
    visibility.observe(element)
    window.addEventListener('scroll', measure, true)
    window.addEventListener('resize', measure)
    // SVG transforms don't trigger resize observers.
    function follow(event: MouseEvent) {
      pointer = { x: event.clientX, y: event.clientY }
      measure()
    }
    if (tracePointer && !select && element instanceof SVGElement) window.addEventListener('mousemove', follow)
    update()
    return () => {
      cancelAnimationFrame(frame)
      visibility.disconnect()
      resize.disconnect()
      window.removeEventListener('scroll', measure, true)
      window.removeEventListener('resize', measure)
      window.removeEventListener('mousemove', follow)
    }
  }, [target, select, tracePointer])
  return <div ref={box} className={styles.mark} hidden>
    {tracePointer && !select && target.element instanceof SVGElement && <svg aria-hidden="true" width="100%" height="100%">
      <line x1="50%" y1="50%" x2="50%" y2="50%" stroke="var(--color-brand)" strokeDasharray="3 6" />
    </svg>}
    {select && <button type="button" aria-label={'选择' + target.label} onClick={select}><span>{String(number).padStart(2, '0')}</span></button>}
  </div>
}
