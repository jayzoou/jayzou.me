import Button from './ui/Button'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import MediaPreview from './MediaPreview'
import { useMermaid } from '../lib/useMermaid'

export default function ArticleDiagram({ children, label, style }: { children: string; label: string; style?: CSSProperties }) {
  const container = useRef<HTMLDivElement>(null)
  const [renderKey, setRenderKey] = useState(0)
  const status = useMermaid(container, children, true, renderKey)
  useEffect(() => {
    const element = container.current
    if (!element) return
    // Mermaid measures the container while rendering. A hidden theater scene
    // (display:none) has zero size, producing an empty 16x16 viewBox. Render on
    // mount as usual, but if the result is degenerate, re-render once the
    // diagram becomes visible so layout is measured correctly.
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      const box = element.querySelector('svg')?.getAttribute('viewBox')?.split(/\s+/).map(Number)
      if (box && box[2] <= 16 && box[3] <= 16) setRenderKey(key => key + 1)
    }, { rootMargin: '200px' })
    observer.observe(element)
    return () => observer.disconnect()
  }, [renderKey])
  const [preview, setPreview] = useState<{ src: string; trigger: HTMLButtonElement }>()
  useEffect(() => {
    if (status !== 'ready') return
    const svg = container.current?.querySelector('svg')
    if (svg && !svg.hasAttribute('aria-labelledby')) svg.setAttribute('aria-label', label)
  }, [status, label])

  return <div className="article-diagram" style={style}>
    <div key={`${children}-${renderKey}`} ref={container} className="mermaid" aria-hidden={status !== 'ready' || undefined}>{children}</div>
    {status === 'loading' && <span role="status" className="diagram-status">正在加载流程图…</span>}
    {status === 'failed' && <span role="status" className="diagram-status">流程图暂时无法显示。</span>}
    {status === 'ready' && <Button className="diagram-zoom" aria-label={`放大：${label}`} onClick={event => {
      const svg = container.current?.querySelector('svg')
      if (!svg) return
      const source = new XMLSerializer().serializeToString(svg)
      setPreview({ src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`, trigger: event.currentTarget })
    }}>放大图表</Button>}
    {preview && <MediaPreview {...preview} fitWidth label={label} onClose={() => setPreview(undefined)} />}
  </div>
}
