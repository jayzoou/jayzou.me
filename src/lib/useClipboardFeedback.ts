import { useEffect, useRef, useState } from 'react'

export function useClipboardFeedback() {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const timer = useRef<number | undefined>(undefined)
  const request = useRef(0)

  useEffect(() => () => {
    request.current += 1
    clearTimeout(timer.current)
  }, [])

  const copy = async (text: string) => {
    const id = ++request.current
    clearTimeout(timer.current)
    try {
      await navigator.clipboard.writeText(text)
      if (id !== request.current) return
      setState('copied')
      timer.current = window.setTimeout(() => setState('idle'), 2000)
    } catch {
      if (id === request.current) setState('failed')
    }
  }
  return { state, copy }
}
