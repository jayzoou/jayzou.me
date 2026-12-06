import { useEffect, useState, type RefObject } from 'react'
import { loadMermaid } from './mermaid'

export function useMermaid(container: RefObject<HTMLElement | null>, source: string, active = true) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')

  useEffect(() => {
    const element = container.current
    if (!active || !element) return
    let cancelled = false
    setStatus('loading')
    void (async () => {
      const mermaid = await loadMermaid()
      if (cancelled) return
      await mermaid.run({ nodes: [element] })
      if (cancelled) return
      setStatus(element.querySelector('svg') ? 'ready' : 'failed')
    })().catch(() => { if (!cancelled) setStatus('failed') })
    return () => { cancelled = true }
  }, [container, source, active])

  return status
}