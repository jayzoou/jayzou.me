import { useLayoutEffect, useRef } from 'react'
import type { SiteRun } from './useSiteFlow'
import s from './Panorama.module.css'

// Both layouts use the same SVG coordinate space as the map. The gutter below
// the diagram keeps paths away from the labels, even on the opposite side.
export default function FlowWire({ wire }: { wire: SiteRun['wire'] }) {
  const svg = useRef<SVGSVGElement>(null)
  const { tech, port, state } = wire
  useLayoutEffect(() => {
    const layer = svg.current
    const map = layer?.parentElement
    if (!layer || !map) return
    const wide = map.querySelector<HTMLElement>(`[data-tech="${tech}"]`)
    const narrow = map.querySelector<HTMLElement>(`[data-strip-tech="${tech}"]`)
    const target = map.querySelector<HTMLElement>(`[data-port="${port}"]`)
    const diagram = map.querySelector<HTMLElement>('[data-phase]')
    const center = map.querySelector<HTMLElement>('.' + s.center)
    if (!target || !wide || !center) return
    const draw = () => {
      const mobile = !wide.offsetWidth
      const button = mobile ? narrow : wide
      const box = layer.getBoundingClientRect()
      if (!button?.offsetWidth || !box.width || !target.offsetWidth) {
        layer.removeAttribute('data-ready')
        return
      }
      const a = button.getBoundingClientRect()
      const b = target.getBoundingClientRect()
      const card = center.getBoundingClientRect()
      const left = a.left < b.left
      const x = (mobile ? a.left + a.width / 2 : left ? a.right : a.left) - box.left
      const y = (mobile ? a.top : a.top + a.height / 2) - box.top
      const cx = b.left + b.width / 2 - box.left
      const bottom = (diagram?.getBoundingClientRect().bottom ?? b.bottom) - box.top
      let endX = cx, endY = bottom + 4
      let bend: string
      if (mobile) {
        const mid = (y + endY) / 2
        bend = `C ${x} ${mid - 4} ${endX} ${mid + 4} ${endX} ${endY}`
        // The gap between the two cards is clear only while publishing.
        if (port === 'build') {
          endY = b.bottom - box.top + 10
          bend += ' V ' + endY
        }
      } else if (port === 'browser' && !left) {
        const lane = bottom + 11
        const edge = (x + card.right - box.left) / 2
        bend = `C ${edge} ${y} ${edge + 14} ${lane} ${edge - 14} ${lane} H ${endX + 14} Q ${endX} ${lane} ${endX} ${endY}`
      } else {
        endX = (left ? b.left : b.right) - box.left + (left ? -9 : 11)
        endY = b.top + b.height / 2 - box.top
        const gutter = (left ? card.left : card.right) - box.left
        const mid = x + (gutter - x) * .62
        bend = `C ${mid} ${y} ${mid} ${endY} ${gutter} ${endY} L ${endX} ${endY}`
      }
      layer.querySelectorAll('path').forEach(path => path.setAttribute('d', `M ${x} ${y} ${bend}`))
      layer.querySelector('g')?.setAttribute('transform', `translate(${endX} ${endY})`)
      layer.setAttribute('data-ready', '')
    }
    const observer = new ResizeObserver(draw)
    for (const node of [map, center, wide, narrow, target, diagram, wide.parentElement, narrow?.parentElement]) {
      if (node) observer.observe(node)
    }
    draw()
    return () => observer.disconnect()
  }, [tech, port])

  return <svg ref={svg} className={s.connection} data-track={tech} data-link={state} aria-hidden>
    <path pathLength="1"/>
    <path pathLength="1"/>
    <g><circle r="3"/><circle r="6"/></g>
  </svg>
}
