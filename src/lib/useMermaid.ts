import { useEffect, useState, type RefObject } from 'react'
import { runMermaid } from './mermaid'

export function useMermaid(container: RefObject<HTMLElement | null>, source: string, active = true, version = 0) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')

  useEffect(() => {
    const element = container.current
    if (!active || !element) return
    let cancelled = false
    setStatus('loading')
    void (async () => {
      await runMermaid([element])
      if (cancelled) return
      setStatus(element.querySelector('svg') ? 'ready' : 'failed')
    })().catch(() => { if (!cancelled) setStatus('failed') })
    return () => { cancelled = true }
  }, [container, source, active, version])

  return status
}