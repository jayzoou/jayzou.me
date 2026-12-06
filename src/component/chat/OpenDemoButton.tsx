import { useEffect, useRef, useState } from 'react'
import type { Artifact } from '../../../shared/ai/contracts'

export interface OpenArtifact {
  artifact: Artifact
  trigger: HTMLButtonElement
  Panel: typeof import('../artifact/ArtifactPanel').default
}

export default function OpenDemoButton({ artifact, onOpen }: { artifact: Artifact; onOpen: (open: OpenArtifact) => void }) {
  const [status, setStatus] = useState<'idle' | 'opening' | 'failed'>('idle')
  const button = useRef<HTMLButtonElement>(null)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  return <><button ref={button} type="button" aria-disabled={status === 'opening' || undefined} onClick={() => {
    const trigger = button.current
    if (!trigger || status === 'opening') return
    setStatus('opening')
    void import('../artifact/ArtifactPanel').then(({ default: Panel }) => {
      if (!mounted.current) return
      setStatus('idle')
      onOpen({ artifact, trigger, Panel })
    }).catch(() => { if (mounted.current) setStatus('failed') })
  }}>{status === 'opening' ? '正在打开 Demo…' : status === 'failed' ? '重试打开 Demo' : '打开 Demo'}</button>
    <span className={status === 'failed' ? 'demo-open-status' : 'sr-only'} role="status">
      {status === 'opening' ? '正在加载源码面板' : status === 'failed' ? 'Demo 面板加载失败。' : ''}
    </span></>
}
