import { useCallback, useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import type { Readings } from '../../lib/explore/targets'
import type { Bounds, Point, Size } from '../../lib/skillLayout'

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const minScale = .55
const maxScale = 2.5
const center: Point = { x: 0, y: 0 }
type Camera = Point & { scale: number }
type Pointer = { start: Point; point: Point }

function midpoint(first: Point, second: Point): Point {
  return { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 }
}

function distance(first: Point, second: Point) {
  return Math.hypot(first.x - second.x, first.y - second.y)
}

export function useSkillCamera(
  viewport: RefObject<HTMLDivElement | null>, world: RefObject<HTMLDivElement | null>,
  size: Size, bounds: Bounds, compact: boolean, touchPan: boolean, publish: (read: () => Readings) => void,
) {
  const view = useRef<Camera>({ ...center, scale: 1 })
  const frame = useRef<number>(0)
  const pointers = useRef(new Map<number, Pointer>())
  const dragging = useRef(false)
  const suppressClick = useRef(false)
  const [scale, setScale] = useState(1)

  const move = useCallback((next: Camera, animate: boolean) => {
    const keepX = Math.min(64, size.width / 4)
    const keepY = Math.min(64, size.height / 4)
    view.current = {
      x: clamp(next.x, keepX - size.width / 2 - bounds.right * next.scale, size.width / 2 - keepX - bounds.left * next.scale),
      y: clamp(next.y, keepY - size.height / 2 - bounds.bottom * next.scale, size.height / 2 - keepY - bounds.top * next.scale),
      scale: next.scale,
    }
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      const { x, y, scale: zoom } = view.current
      if (world.current) {
        world.current.toggleAttribute('data-animate', animate)
        world.current.style.transform = `translate(${x}px, ${y}px) scale(${zoom})`
      }
      publish(() => ({
        '画布宽度': `${size.width} px`, '缩放': `${Math.round(zoom * 100)}%`,
        '横向平移': `${Math.round(x)} px`, '纵向平移': `${Math.round(y)} px`,
      }))
      setScale(zoom)
    })
  }, [bounds, size, world, publish])

  const fit = useCallback((animate = true) => {
    if (!size.width || !size.height) return
    const extentX = Math.max(Math.abs(bounds.left), Math.abs(bounds.right)) * 2
    const extentY = compact ? bounds.bottom - bounds.top : Math.max(Math.abs(bounds.top), Math.abs(bounds.bottom)) * 2
    const zoom = clamp(Math.min((size.width - (compact ? 16 : 24)) / extentX, (size.height - 32) / extentY), minScale, 1)
    const y = compact ? -(bounds.top + bounds.bottom) / 2 * zoom : 0
    move({ x: 0, y, scale: zoom }, animate)
  }, [bounds, compact, move, size])

  useEffect(() => {
    fit(false)
    return () => cancelAnimationFrame(frame.current)
  }, [fit])

  const localPoint = useCallback((event: { clientX: number; clientY: number }, element: HTMLElement): Point => {
    const rect = element.getBoundingClientRect()
    return { x: event.clientX - rect.left - rect.width / 2, y: event.clientY - rect.top - rect.height / 2 }
  }, [])

  const zoomBy = useCallback((factor: number, from = center, to = from, animate = true) => {
    const current = view.current
    const zoom = clamp(current.scale * factor, minScale, maxScale)
    const ratio = zoom / current.scale
    move({ x: to.x - (from.x - current.x) * ratio, y: to.y - (from.y - current.y) * ratio, scale: zoom }, animate)
  }, [move])

  useEffect(() => {
    const element = viewport.current
    if (!element) return
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return
      event.preventDefault()
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? element.clientHeight : 1
      zoomBy(Math.exp(-event.deltaY * unit * .003), localPoint(event, element), undefined, false)
    }
    element.addEventListener('wheel', wheel, { passive: false })
    return () => element.removeEventListener('wheel', wheel)
  }, [localPoint, viewport, zoomBy])

  function panBy(delta: Point) {
    const current = view.current
    move({ ...current, x: current.x + delta.x, y: current.y + delta.y }, false)
  }

  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    const active = pointers.current
    if (!active.size) suppressClick.current = false
    if (event.button !== 0 || active.size >= 2 || (event.pointerType === 'touch' && !touchPan)) return
    if (!(event.target instanceof Element)) return
    const point = localPoint(event, event.currentTarget)
    active.set(event.pointerId, { start: point, point })
    event.target.setPointerCapture(event.pointerId)
    if (active.size === 2) dragging.current = true
  }

  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    const active = pointers.current
    const pointer = active.get(event.pointerId)
    if (!pointer) return
    const previous = pointer.point
    pointer.point = localPoint(event, event.currentTarget)
    if (!dragging.current && distance(pointer.start, pointer.point) < 6) return
    dragging.current = true
    event.currentTarget.setAttribute('data-dragging', '')
    const other = active.size === 2 ? [...active.values()].find(candidate => candidate !== pointer) : undefined
    if (other) {
      const from = midpoint(previous, other.point)
      const to = midpoint(pointer.point, other.point)
      zoomBy(distance(pointer.point, other.point) / Math.max(1, distance(previous, other.point)), from, to, false)
    } else {
      panBy({ x: pointer.point.x - previous.x, y: pointer.point.y - previous.y })
    }
  }

  function pointerEnd(event: PointerEvent<HTMLDivElement>) {
    const active = pointers.current
    if (!active.delete(event.pointerId)) return
    if (dragging.current) suppressClick.current = true
    if (active.size) return
    dragging.current = false
    event.currentTarget.removeAttribute('data-dragging')
  }

  return { fit, zoomBy, panBy, scale, minScale, maxScale, pointerDown, pointerMove, pointerEnd, suppressClick }
}
