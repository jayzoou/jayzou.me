import { useEffect, useRef, useState, type CSSProperties } from 'react'
import MediaPreview from './MediaPreview'
import { loadMermaid } from '../lib/mermaid'

export default function ArticleDiagram({ children, label, style }: { children: string; label: string; style?: CSSProperties }) {
  const container = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [preview, setPreview] = useState<{ src: string; trigger: HTMLButtonElement }>()
  useEffect(() => {
    const diagram = container.current
    if (!diagram) return
    let cancelled = false
    void (async () => {
      const mermaid = await loadMermaid()
      if (cancelled) return
      await mermaid.run({ nodes: [diagram] })
      if (cancelled) return
      const svg = diagram.querySelector('svg')
      if (svg && !svg.hasAttribute('aria-labelledby')) svg.setAttribute('aria-label', label)
      setStatus(svg ? 'ready' : 'failed')
    })().catch(() => { if (!cancelled) setStatus('failed') })
    return () => { cancelled = true }
  }, [children, label])

  return <div className="article-diagram" style={style}>
    <div ref={container} className="mermaid" aria-hidden={status !== 'ready' || undefined}>{children}</div>
    {status === 'loading' && <span role="status" className="diagram-status">正在加载流程图…</span>}
    {status === 'failed' && <span role="status" className="diagram-status">流程图暂时无法显示。</span>}
    {status === 'ready' && <button type="button" className="diagram-zoom" aria-label={`放大：${label}`} onClick={event => {
      const svg = container.current?.querySelector('svg')
      if (!svg) return
      const source = new XMLSerializer().serializeToString(svg)
      setPreview({ src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`, trigger: event.currentTarget })
    }}>放大图表</button>}
    {preview && <MediaPreview {...preview} label={label} onClose={() => setPreview(undefined)} />}
  </div>
}
