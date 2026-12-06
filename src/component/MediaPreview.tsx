import { useEffect, useRef, useState } from 'react'
import { useModalDialog } from '../lib/useModalDialog'

const clampScale = (value: number) => Math.min(4, Math.max(1, value))

export default function MediaPreview({ src, label, onClose, trigger }: {
  src: string; label: string; onClose: () => void; trigger: HTMLButtonElement
}) {
  const ref = useModalDialog(trigger)
  const canvas = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(() => matchMedia('(pointer: coarse)').matches ? 1.25 : 1)
  useEffect(() => {
    const element = canvas.current
    if (!element) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      setScale(current => clampScale(current * Math.exp(-event.deltaY * 0.002)))
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [])
  const zoomed = scale > 1
  const setZoom = (next: number) => {
    setScale(next)
    canvas.current?.scrollTo(0, 0)
  }
  return <dialog ref={ref} className="media-preview" aria-label={label}
    onCancel={event => { event.preventDefault(); onClose() }}
    onClick={event => { if (event.target === event.currentTarget) onClose() }}>
    <div className="media-preview-body">
      <div className="media-preview-heading">
        <strong>{label}</strong>
        <button type="button" onClick={() => setZoom(zoomed ? 1 : 1.25)}>{zoomed ? '适应宽度' : '放大'}</button>
        <button type="button" autoFocus onClick={onClose}>关闭</button>
      </div>
      <div ref={canvas} className="media-preview-scroll" data-zoomed={zoomed || undefined}
        role="region" aria-label="图片预览区域" tabIndex={0}
        onDoubleClick={() => setZoom(zoomed ? 1 : 2)}>
        <img src={src} alt={label} style={{ width: `${scale * 100}%`, maxWidth: zoomed ? 'none' : undefined }} />
      </div>
    </div>
  </dialog>
}