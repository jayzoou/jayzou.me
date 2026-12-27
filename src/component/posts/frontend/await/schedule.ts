export const waits = {
  sync: ['同步计算', 'calculate(batch)'],
  ready: ['立即成功', 'await Promise.resolve()'],
  micro: ['微任务完成', 'await new Promise(r => queueMicrotask(r))'],
  timer: ['定时器完成', 'await new Promise(r => setTimeout(r, 0))'],
} as const
export type Wait = keyof typeof waits
export type Method = 'setTimeout' | 'scheduler.yield'

export function schedulerAPI() {
  const api = (window as Window & { scheduler?: { yield?: () => Promise<void> } }).scheduler
  return api?.yield?.bind(api)
}

function timer(signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const id = window.setTimeout(() => {
      signal.removeEventListener('abort', cancel)
      resolve()
    }, 0)
    function cancel() {
      clearTimeout(id)
      reject(signal.reason)
    }
    signal.addEventListener('abort', cancel, { once: true })
  })
}

// Deliberately bounded synthetic load. The separate pixel experiment does real work.
function work(ms: number) {
  const until = performance.now() + ms
  while (performance.now() < until) { /* hold this thread */ }
}

export function sampleFrames(signal: AbortSignal, read: () => void) {
  let frame = requestAnimationFrame(sample)
  function sample() {
    read()
    frame = requestAnimationFrame(sample)
  }
  const stop = () => cancelAnimationFrame(frame)
  signal.addEventListener('abort', stop, { once: true })
  return stop
}

export async function batches(mode: Wait, progress: HTMLProgressElement, signal: AbortSignal) {
  progress.value = 0
  const start = performance.now()
  const writes: number[] = []
  const samples: number[] = []
  const probe = new Promise<{ value: number; time: number }>(resolve => {
    const id = window.setTimeout(() => resolve({ value: progress.value, time: performance.now() - start }), 0)
    signal.addEventListener('abort', () => clearTimeout(id), { once: true })
  })
  const stop = sampleFrames(signal, () => samples.push(progress.value))
  for (let i = 1; i <= 12; i++) {
    work(8)
    progress.value = i
    writes.push(performance.now() - start)
    if (i === 12) break
    if (mode === 'ready') await Promise.resolve()
    if (mode === 'micro') await new Promise<void>(resolve => queueMicrotask(resolve))
    if (mode === 'timer') await timer(signal)
    signal.throwIfAborted()
  }
  stop()
  return { label: waits[mode][0], writes, samples, elapsed: writes[11], probe: await probe }
}

export async function slices(method: Method, budget: number, progress: HTMLProgressElement, signal: AbortSignal) {
  const yieldTask = method === 'scheduler.yield' ? schedulerAPI() : () => timer(signal)
  if (!yieldTask) throw Error('当前浏览器没有 scheduler.yield，请换用定时器。')
  progress.value = 0
  let samples = 0
  const stop = sampleFrames(signal, () => { samples++ })
  const start = performance.now()
  let from = start
  const spans: { start: number; duration: number }[] = []
  for (let i = 1; i <= 96; i++) {
    work(1)
    const now = performance.now()
    if (now - from < budget && i < 96) continue
    progress.value = i
    spans.push({ start: from - start, duration: now - from })
    if (i < 96) {
      await yieldTask()
      signal.throwIfAborted()
      from = performance.now()
    }
  }
  stop()
  return { label: method + ' · ' + budget + ' ms', spans, samples, elapsed: performance.now() - start }
}
