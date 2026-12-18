import { useCallback, useEffect, useRef, useState } from 'react'
import type { Compilation } from './compile'

type Run = { id: number; js: string }
type Problem = { error: string; line?: number }
type Response = { id: number; result: Compilation }

export function useRunner(initial: string, manual = false) {
  const [run, preview] = useState<Run>()
  const [problem, report] = useState<Problem>()
  const [status, describe] = useState('加载编译器…')
  const [logs, log] = useState<string[]>([])
  const worker = useRef<Worker | null>(null)
  const sequence = useRef(0)
  const timer = useRef<number | undefined>(undefined)

  const submit = useCallback((source: string, mode: 'now' | 'auto' | 'pause') => {
    const id = ++sequence.current
    clearTimeout(timer.current)
    report(undefined)
    if (mode === 'pause') {
      describe('有改动，待运行')
      return
    }
    describe(mode === 'auto' ? '等待输入…' : '正在编译…')
    function unavailable() {
      worker.current?.terminate()
      worker.current = null
      clearTimeout(timer.current)
      describe('未能编译')
      report({ error: '编译器加载失败或超时。请点「运行」重试。' })
    }
    timer.current = window.setTimeout(() => {
      try {
        worker.current ??= new Worker(new URL('./compiler.worker.ts', import.meta.url), { type: 'module' })
        worker.current.onerror = event => {
          event.preventDefault()
          if (id === sequence.current) unavailable()
        }
        worker.current.onmessage = ({ data }: MessageEvent<Response>) => {
          if (data.id !== sequence.current) return
          clearTimeout(timer.current)
          if ('error' in data.result) {
            describe('编译出错')
            report(data.result)
            return
          }
          describe('正在运行…')
          log([])
          preview({ id: data.id, js: data.result.js })
        }
        worker.current.postMessage({ id, source })
        timer.current = window.setTimeout(unavailable, 20000)
      } catch { unavailable() }
    }, mode === 'auto' ? 400 : 0)
  }, [])

  useEffect(() => {
    submit(initial, manual ? 'pause' : 'now')
    return () => {
      clearTimeout(timer.current)
      worker.current?.terminate()
      worker.current = null
    }
  }, [initial, manual, submit])

  const receive = useCallback((id: number, message: unknown) => {
    if (id !== sequence.current || !message || typeof message !== 'object' ||
      !('type' in message) || !('text' in message) || typeof message.text !== 'string') return
    const text = message.text.slice(0, 400)
    if (message.type === 'ready') describe('已运行')
    if (message.type === 'log') log(previous => [...previous.slice(-5), text])
    if (message.type === 'error') {
      describe('运行出错')
      report({ error: text })
      preview(undefined)
    }
  }, [])

  return { submit, run, problem, status, logs, receive }
}
