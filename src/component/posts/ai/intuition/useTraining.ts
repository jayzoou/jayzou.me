import { useContext, useEffect, useState } from 'react'
import { lessonMode } from '../../event-loop/lessonMode'

// A reader can leave the experiment while the browser is still computing.
export function useTraining<T>(createWorker: () => Worker) {
  const mode = useContext(lessonMode)
  const [status, setStatus] = useState<'idle' | 'running' | 'error' | 'ready'>('idle')
  const [result, save] = useState<T>()
  useEffect(() => {
    if (status !== 'running' || mode === 'read') return
    try {
      const worker = createWorker()
      worker.onmessage = (event: MessageEvent<T>) => {
        save(event.data)
        setStatus('ready')
      }
      worker.onerror = () => setStatus('error')
      return () => worker.terminate()
    } catch {
      setStatus('error')
    }
  }, [status, mode, createWorker])
  return { status, result, start: () => setStatus('running') }
}
