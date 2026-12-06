import { useEffect, useRef, useState } from 'react'
import { useModalDialog } from '../lib/useModalDialog'

export default function MediaPreview({ src, label, onClose, trigger }: {
  src: string; label: string; onClose: () => void; trigger: HTMLButtonElement
}) {
  const ref = useModalDialog(trigger)
  const canvas = useRef<HTMLDivElement>(null)
  const [zoomed, setZoomed] = useState(false)
  useEffect(() => { setZoomed(matchMedia('(pointer: coarse)').matches) }, [])
  return <dialog ref={ref} className="media-preview" aria-label={label}
    onCancel={event => { event.preventDefault(); onClose() }}
    onClick={event => { if (event.target === event.currentTarget) onClose() }}>
    <div className="media-preview-body">
      <div className="media-preview-heading">
        <strong>{label}</strong>
        <button type="button" onClick={() => {
          setZoomed(value => !value)
          canvas.current?.scrollTo(0, 0)
        }}>{zoomed ? '适应宽度' : '放大'}</button>
        <button type="button" autoFocus onClick={onClose}>关闭</button>
      </div>
      <div ref={canvas} className="media-preview-scroll" data-zoomed={zoomed || undefined}
        role="region" aria-label="图片预览区域" tabIndex={0}>
        <img src={src} alt={label} />
      </div>
    </div>
  </dialog>
}
