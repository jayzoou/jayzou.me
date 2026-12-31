import Button from './ui/Button'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { flushSync } from 'react-dom'
import { useModalDialog } from '../lib/useModalDialog'

const clampScale = (value: number) => Math.min(4, Math.max(1, value))
type Point = { x: number; y: number }

function imageBounds(image: HTMLImageElement, fitted: boolean) {
  const box = image.getBoundingClientRect()
  if (!fitted) return box
  const ratio = Math.min(box.width / image.naturalWidth, box.height / image.naturalHeight)
  const width = image.naturalWidth * ratio
  const height = image.naturalHeight * ratio
  return { x: box.x + (box.width - width) / 2, y: box.y + (box.height - height) / 2, width, height }
}

export default function MediaPreview({ src, label, onClose, trigger, fitToScreen = false, fitWidth = false }: {
  src: string; label: string; onClose: () => void; trigger: HTMLButtonElement; fitToScreen?: boolean; fitWidth?: boolean
}) {
  const ref = useModalDialog(trigger)
  const canvas = useRef<HTMLDivElement>(null)
  const image = useRef<HTMLImageElement>(null)
  const touches = useRef(new Map<number, Point>())
  const pinch = useRef<{ distance: number; scale: number; anchorX: number; anchorY: number } | null>(null)
  const pinchFrame = useRef(0)
  const restorePinchAnchor = useRef<(() => void) | null>(null)
  const [scale, setScale] = useState(() => !fitWidth && !fitToScreen && matchMedia('(pointer: coarse)').matches ? 1.25 : 1)
  useEffect(() => {
    const element = canvas.current
    if (!element) return
    const onWheel = (event: WheelEvent) => {
      const picture = image.current
      if (!picture?.naturalWidth || !(event.ctrlKey || event.metaKey)) return
      event.preventDefault()
      const before = imageBounds(picture, !element.hasAttribute('data-zoomed'))
      const x = (event.clientX - before.x) / before.width
      const y = (event.clientY - before.y) / before.height
      flushSync(() => setScale(current => clampScale(current * Math.exp(-event.deltaY * .002))))
      const after = imageBounds(picture, !element.hasAttribute('data-zoomed'))
      element.scrollBy(after.x + after.width * x - event.clientX, after.y + after.height * y - event.clientY)
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      element.removeEventListener('wheel', onWheel)
      cancelAnimationFrame(pinchFrame.current)
    }
  }, [])
  const zoomed = scale > 1
  const fitLabel = fitToScreen ? '适应屏幕' : '适应宽度'
  const buttonScale = fitToScreen ? 2 : 1.25
  const setZoom = (next: number) => {
    cancelAnimationFrame(pinchFrame.current)
    pinchFrame.current = 0
    restorePinchAnchor.current = null
    setScale(next)
    canvas.current?.scrollTo(0, 0)
  }
  function startTouch(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'touch' || touches.current.size >= 2) return
    const point = { x: event.clientX, y: event.clientY }
    const other = touches.current.values().next().value
    touches.current.set(event.pointerId, point)
    event.currentTarget.setPointerCapture(event.pointerId)
    if (!other || !image.current?.naturalWidth) return
    const bounds = imageBounds(image.current, !zoomed)
    pinch.current = {
      distance: Math.max(1, Math.hypot(point.x - other.x, point.y - other.y)),
      scale,
      anchorX: ((point.x + other.x) / 2 - bounds.x) / bounds.width,
      anchorY: ((point.y + other.y) / 2 - bounds.y) / bounds.height,
    }
  }

  function moveTouch(event: PointerEvent<HTMLDivElement>) {
    const points = touches.current
    const previous = points.get(event.pointerId)
    if (!previous) return
    const next = { x: event.clientX, y: event.clientY }
    points.set(event.pointerId, next)
    const element = event.currentTarget
    if (points.size === 1) {
      if (zoomed) element.scrollBy(previous.x - next.x, previous.y - next.y)
      return
    }

    const other = [...points.values()].find(point => point !== next)
    const picture = image.current
    const start = pinch.current
    if (!other || !picture || !start) return
    const nextScale = clampScale(start.scale * Math.hypot(next.x - other.x, next.y - other.y) / start.distance)
    if (nextScale !== scale) flushSync(() => setScale(nextScale))
    restorePinchAnchor.current = () => {
      const after = imageBounds(picture, nextScale === 1)
      element.scrollBy(after.x + after.width * start.anchorX - (next.x + other.x) / 2,
        after.y + after.height * start.anchorY - (next.y + other.y) / 2)
    }
    if (pinchFrame.current) return
    pinchFrame.current = requestAnimationFrame(() => {
      // Let the resized image establish the scroll range before restoring the touch anchor.
      pinchFrame.current = requestAnimationFrame(() => {
        pinchFrame.current = 0
        restorePinchAnchor.current?.()
        restorePinchAnchor.current = null
      })
    })
  }

  function endTouch(event: PointerEvent<HTMLDivElement>) {
    if (touches.current.delete(event.pointerId)) pinch.current = null
  }
  return <dialog ref={ref} className="media-preview" aria-label={label}
    onCancel={event => { event.preventDefault(); onClose() }}
    onClick={event => { if (event.target === event.currentTarget) onClose() }}>
    <div className="media-preview-body">
      <div className="media-preview-heading">
        <strong>{label}</strong>
        <Button onClick={() => setZoom(zoomed ? 1 : buttonScale)}>{zoomed ? fitLabel : '放大'}</Button>
        <Button autoFocus onClick={onClose}>关闭</Button>
      </div>
      <div ref={canvas} className="media-preview-scroll" data-zoomed={zoomed || undefined} data-fit-screen={fitToScreen && !zoomed || undefined}
        data-touch-zoom={fitToScreen || undefined}
        role="region" aria-label="图片预览区域" tabIndex={0}
        onPointerDown={fitToScreen ? startTouch : undefined} onPointerMove={fitToScreen ? moveTouch : undefined}
        onLostPointerCapture={endTouch}
        onDoubleClick={() => setZoom(zoomed ? 1 : 2)}>
        <img ref={image} src={src} alt={label} style={{ width: `${scale * 100}%` }} />
      </div>
    </div>
  </dialog>
}
