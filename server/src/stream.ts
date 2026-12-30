import { traceSchema, type ReportTrace } from '../../shared/ai/trace.js'
import { createUIMessageStreamResponse, type UIMessageChunk } from 'ai'
import { contractVersion } from '../../shared/ai/contracts.js'

type Events = AsyncGenerator<UIMessageChunk>

// Pass the combined signal into upstream work so canceling a browser response
// also stops model requests, including while waiting for the next token.
export function eventResponse(source: Events | ((signal: AbortSignal, report: ReportTrace) => Events), requestSignal: AbortSignal, onClose = () => {}) {
  const controller = new AbortController()
  const signal = AbortSignal.any([requestSignal, controller.signal])
  let stopped = false
  let reports = 0
  let models = 0
  let toolEvents = 0
  let output: ReadableStreamDefaultController<UIMessageChunk>
  // SDK callbacks can fire while the next text chunk is still pending.
  const events = typeof source === 'function' ? source(signal, event => {
    if (stopped || signal.aborted || !output) return
    reports++
    if (event.stage === 'model') models++
    const data = traceSchema.safeParse(event)
    if (data.success) output.enqueue({ type: 'data-chatTrace', transient: true, data: data.data })
  }) : source
  let cleaned = false
  const cleanup = () => {
    if (cleaned) return
    cleaned = true
    requestSignal.removeEventListener('abort', onAbort)
    onClose()
  }
  const stop = () => {
    stopped = true
    controller.abort()
    cleanup()
    void events.return(undefined).catch(() => {})
  }
  const onAbort = () => { if (!stopped) { stop(); output.close() } }
  const stream = new ReadableStream<UIMessageChunk>({
    start(value) {
      output = value
      requestSignal.addEventListener('abort', onAbort, { once: true })
      if (requestSignal.aborted) onAbort()
    },
    async pull(value) {
      try {
        if (stopped) return
        const next = await events.next()
        if (stopped) return
        if (next.done) { stopped = true; cleanup(); value.close() }
        else {
          if (next.value.type.startsWith('tool-')) toolEvents++
          if (reports && next.value.type === 'finish') {
            value.enqueue({ type: 'data-chatTrace', transient: true, data: { stage: 'end', reports, models, toolEvents } })
          }
          value.enqueue(next.value)
        }
      } catch {
        if (stopped) return
        stop()
        value.enqueue({ type: 'error', errorText: '回复中断，请稍后重试。' })
        value.close()
      }
    },
    cancel: stop,
  })
  return createUIMessageStreamResponse({ stream, headers: { 'Cache-Control': 'private, no-store, no-transform', 'X-Accel-Buffering': 'no', 'X-Portfolio-Contract': contractVersion } })
}
