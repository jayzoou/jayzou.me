export type Stage = '等待' | '运行' | '退避' | '完成' | '失败' | '已取消'
export type Task = { id: number; stage: Stage; attempts: number }
export type Snapshot = { jobs: Task[]; peak: number; completed: number[]; active: number; ms: number }

export function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason)
    function cancel() {
      window.clearTimeout(timer)
      reject(signal.reason)
    }
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', cancel)
      resolve()
    }, ms)
    signal.addEventListener('abort', cancel, { once: true })
  })
}

export async function pool(count: number, limit: number, signal: AbortSignal, run: (i: number) => Promise<void>) {
  if (!Number.isInteger(limit) || limit < 1) throw new RangeError('并发数必须是正整数')
  let next = 0
  async function work() {
    while (!signal.aborted && next < count) {
      const i = next++
      await run(i)
    }
  }
  await Promise.all(Array.from({ length: Math.min(count, limit) }, work))
}

export async function develop(limit: number, unit: number, retry: boolean, errors: number,
  signal: AbortSignal, update: (state: Snapshot) => void) {
  const jobs = Array.from({ length: 100 }, (_, i): Task => ({ id: i + 1, stage: '等待', attempts: 0 }))
  const completed: number[] = []
  const start = performance.now()
  let peak = 0
  let active = 0
  function snapshot() {
    update({ jobs: jobs.map(job => ({ ...job })), completed: completed.slice(), active, peak, ms: performance.now() - start })
  }
  async function run(i: number) {
    const job = jobs[i]
    while (!signal.aborted) {
      job.attempts++
      job.stage = '运行'
      peak = Math.max(peak, ++active)
      snapshot()
      try {
        await wait(unit * (3 - i % 3), signal)
      } catch {
        job.stage = '已取消'
        return
      } finally {
        active--
      }
      // A repeatable fault pattern lets two strategies see the same failures.
      if (job.attempts === 1 && (job.id * 7) % 100 < errors) {
        if (!retry) {
          job.stage = '失败'
          return
        }
        job.stage = '退避'
        snapshot()
        await wait(2 * unit, signal).catch(() => { job.stage = '已取消' })
      } else {
        job.stage = '完成'
        completed.push(job.id)
        return
      }
    }
  }
  await pool(jobs.length, limit, signal, run)
  for (const job of jobs) {
    if (job.stage === '等待' || job.stage === '退避') job.stage = '已取消'
  }
  snapshot()
}

export async function deadline(abort: boolean, signal: AbortSignal) {
  let running = 0
  let peak = 0
  const pending: Promise<void>[] = []
  const start = performance.now()
  const events: string[] = []
  const log = (message: string) => events.push(`${Math.round(performance.now() - start)} ms · ${message} · 运行 ${running}`)
  await pool(6, 3, signal, async i => {
    const request = new AbortController()
    const timer = new AbortController()
    const cancel = () => { request.abort(); timer.abort() }
    signal.addEventListener('abort', cancel, { once: true })
    peak = Math.max(peak, ++running)
    log('启动 ' + (i + 1))
    const job = wait(i < 3 ? 600 : 50, request.signal).catch(() => {}).finally(() => {
      running--
      log((request.signal.aborted ? '取消 ' : '结束 ') + (i + 1))
      signal.removeEventListener('abort', cancel)
    })
    pending.push(job)
    const timeout = wait(150, timer.signal).then(() => true, () => false)
    const expired = await Promise.race([timeout, job.then(() => false)])
    timer.abort()
    if (expired) {
      log('超时 ' + (i + 1))
      if (abort) {
        request.abort()
        await job
      }
    }
  })
  const left = running
  log('调度结束')
  await Promise.all(pending)
  return { peak, left, events }
}
