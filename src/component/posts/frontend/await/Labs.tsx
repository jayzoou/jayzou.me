import { useContext, useEffect, useRef, useState } from 'react'
import { lessonMode } from '../../event-loop/lessonMode'
import { Lab, Pick, Slider } from '../Lab'
import { batches, sampleFrames, schedulerAPI, slices, waits, type Method, type Wait } from './schedule'
import { histogram } from './brightness'
import s from './Labs.module.css'

const time = (ms: number) => ms.toFixed(1) + ' ms'

function useExperiment<T extends { label: string }>() {
  const mode = useContext(lessonMode)
  const current = useRef<AbortController | null>(null)
  const [results, setResults] = useState<T[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (mode === 'read') setBusy(false)
    return () => {
      current.current?.abort()
      current.current = null
    }
  }, [mode])
  async function run(test: (signal: AbortSignal) => Promise<T>) {
    if (current.current) return
    const controller = new AbortController()
    current.current = controller
    setBusy(true)
    setError('')
    try {
      const result = await test(controller.signal)
      if (!controller.signal.aborted) setResults(old => [result, ...old.filter(r => r.label !== result.label)].slice(0, 4))
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : '运行失败，请重试。')
    } finally {
      if (current.current === controller) {
        controller.abort()
        current.current = null
        setBusy(false)
      }
    }
  }
  return { run, results, busy, error }
}

export function BatchLab() {
  const [mode, set] = useState<Wait>('ready')
  const progress = useRef<HTMLProgressElement>(null)
  const { run, results, busy, error } = useExperiment<Awaited<ReturnType<typeof batches>>>()
  const latest = results[0]
  return <Lab title="12 批照片，进度读到了几？" kind="本机运行 · 模拟计算负载">
    <div role="group" aria-label="每批之间" className={s.choices}>
      {(Object.keys(waits) as Wait[]).map(id => <button type="button" key={id} aria-pressed={mode === id}
        disabled={busy} onClick={() => set(id)}>{waits[id][0]}</button>)}
    </div>
    <div className={s.line}>{mode === 'sync' ? '不等待，直接算下一批' : waits[mode][1]}</div>
    <div className={s.photo}>
      <img src="/favicon.svg" width="54" height="54" alt="阿橘" />
      <progress ref={progress} max={12} value={0} aria-label="已处理批次" />
    </div>
    <div className="br-row">
      <button type="button" className="br-action" disabled={busy} onClick={() => {
        const bar = progress.current
        if (bar) void run(signal => batches(mode, bar, signal))
      }}>{busy ? '计算中…' : '处理 12 批'}</button>
    </div>
    <div role="status" className={s.note}>{error || (busy ? '正在记录进度…' : latest
      ? latest.label + ' · 定时器读到 ' + latest.probe.value + ' / 12，' + (latest.probe.value === 12 ? '这时已经全部算完。' : '还有 ' + (12 - latest.probe.value) + ' 批没算。')
      : '先运行「立即成功」，再换一种写法。每种保留最近一次。')}</div>
    {latest && <>
      <table className={s.rows} aria-label="四种写法的实测结果">
        <thead><tr><th>写法</th><th>定时器读到</th><th>帧回调</th><th>总耗时</th></tr></thead>
        <tbody>{results.map(r => <tr key={r.label}><th scope="row">{r.label}</th><td><b>{r.probe.value} / 12</b></td>
          <td>{r.samples.length} 次</td><td>{time(r.elapsed)}</td></tr>)}</tbody>
      </table>
      <details className={s.details}>
        <summary>查看「{latest.label}」的 12 次写入</summary>
        <div>定时器在开始后 {time(latest.probe.time)} 读到 {latest.probe.value} / 12。</div>
        <div>帧回调读数 · {latest.samples.join('、') || '没有中间读数'}</div>
        <div className={s.writes}>{latest.writes.map((ms, i) => <span key={i}>第 {i + 1} 批 <b>{time(ms)}</b></span>)}</div>
      </details>
    </>}
    <small>每批在主线程上计算约 8 ms。帧回调只统计计算期间运行的 requestAnimationFrame 回调。</small>
  </Lab>
}

const methods: Method[] = ['setTimeout', 'scheduler.yield']
export function SliceLab() {
  const [budget, setBudget] = useState(8)
  const [method, setMethod] = useState<Method>('setTimeout')
  const [supported, setSupported] = useState<boolean>()
  const progress = useRef<HTMLProgressElement>(null)
  const { run, results, busy, error } = useExperiment<Awaited<ReturnType<typeof slices>>>()
  useEffect(() => { setSupported(!!schedulerAPI()) }, [])
  const latest = results[0]
  return <Lab title="每次连续算多久？" kind="本机运行 · 96 份模拟计算">
    <fieldset disabled={busy} className={s.controls}>
      <Pick label="让出方式" options={methods} value={method} onPick={setMethod} />
      <Slider label="每段预算" min={2} max={48} step={2} value={budget} unit=" ms" change={setBudget} />
    </fieldset>
    <progress ref={progress} max={96} value={0} aria-label="已完成份数" className={s.progress} />
    <div className="br-row">
      <button type="button" className="br-action" disabled={busy || (method === 'scheduler.yield' && !supported)}
        onClick={() => {
          const bar = progress.current
          if (bar) void run(signal => slices(method, budget, bar, signal))
        }}>{busy ? '分批计算中…' : '按预算计算'}</button>
    </div>
    <div role="status" className={s.note}>{method === 'scheduler.yield' && supported === false
      ? '当前浏览器不支持 scheduler.yield。可以切回 setTimeout。'
      : error || (busy ? '正在计时…' : latest ? '刚才用 ' + latest.label + '，共分成 ' + latest.spans.length + ' 段。' : '用 8 ms 跑一次，再把预算改成 32 ms。')}</div>
    {latest && <>
      <div className={s.track} aria-hidden="true">{latest.spans.map(span => <i key={span.start} style={{
        left: span.start / latest.elapsed * 100 + '%', width: span.duration / latest.elapsed * 100 + '%',
      }} />)}</div>
      <small>橙色是本次计算的各段，间隔包含等待与调度耗时。</small>
      <table className={s.rows + ' ' + s.budget} aria-label="不同预算的实测结果">
        <thead><tr><th>写法与预算</th><th>让出</th><th>最长段</th><th>帧回调</th><th>总耗时</th></tr></thead>
        <tbody>{results.map(r => <tr key={r.label}><th scope="row">{r.label}</th><td>{r.spans.length - 1}</td>
          <td><b>{Math.max(...r.spans.map(span => span.duration)).toFixed(1)}</b></td><td>{r.samples}</td><td>{r.elapsed.toFixed(1)}</td></tr>)}</tbody>
      </table>
      <small>时间单位为 ms，保留最近四种设置。最长段按连续计算的起止时间测量。</small>
    </>}
  </Lab>
}

function scanInWorker(pixels: Uint8ClampedArray, signal: AbortSignal) {
  return new Promise<Uint32Array>((resolve, reject) => {
    const worker = new Worker(new URL('./brightness.worker.ts', import.meta.url), { type: 'module' })
    signal.addEventListener('abort', () => {
      worker.terminate()
      reject(signal.reason)
    }, { once: true })
    worker.onmessage = (event: MessageEvent<Uint32Array>) => resolve(event.data)
    worker.onerror = () => reject(Error('Worker 加载失败，请重试。'))
    worker.postMessage(pixels)
  })
}

async function measurePixels(image: HTMLImageElement, threaded: boolean, signal: AbortSignal) {
  await image.decode()
  signal.throwIfAborted()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const context = canvas.getContext('2d')
  if (!context) throw Error('浏览器无法读取画布。')
  context.fillStyle = '#daeee5'
  context.fillRect(0, 0, 512, 512)
  context.drawImage(image, 0, 0, 512, 512)
  const pixels = context.getImageData(0, 0, 512, 512).data
  let frames = 0
  const stop = sampleFrames(signal, () => { frames++ })
  const start = performance.now()
  const bins = threaded ? await scanInWorker(pixels, signal) : histogram(pixels)
  stop()
  return { label: threaded ? 'Worker' : '主线程', bins, elapsed: performance.now() - start, frames }
}

export function PixelLab() {
  const image = useRef<HTMLImageElement>(null)
  const { run, results, busy, error } = useExperiment<Awaited<ReturnType<typeof measurePixels>>>()
  const [latest, previous] = results
  const match = previous && latest.bins.every((n, i) => n === previous.bins[i])
  return <Lab title="阿橘的亮度分布" kind="本机运行 · 实际像素">
    <div className={s.chart}>
      <img ref={image} src="/favicon.svg" width="92" height="92" alt="浅绿背景上的阿橘" />
      <div>
        <div className={s.histogram}>{Array.from({ length: 16 }, (_, i) =>
          <i key={i} style={{ height: latest ? latest.bins[i] / Math.max(...latest.bins) * 100 + '%' : 0 }} />)}</div>
        <small>暗 ← 16 档 → 亮</small>
      </div>
    </div>
    <div className="br-row">
      {['主线程', 'Worker'].map((name, i) => <button type="button" disabled={busy} key={name} onClick={() => {
        const icon = image.current
        if (icon) void run(signal => measurePixels(icon, i === 1, signal))
      }}>用{name === 'Worker' ? ' Worker ' : name}计算</button>)}
    </div>
    <div role="status" className={s.note}>{error || (busy ? '计算中…' : previous ? (match ? '两次结果逐档相同。' : '两次结果有差异，请重跑核对。')
      : latest ? '换到另一条线程，核对每一档的像素数。' : '分别算一次，看看哪次有帧回调穿插进来。')}</div>
    {results.map(r => <div key={r.label} className={s.record}><b>{r.label}</b><span>{time(r.elapsed)}</span><span>帧回调 {r.frames} 次</span></div>)}
    {latest && <details className={s.details}><summary>核对 16 档像素数</summary>
      {results.map(r => <div key={r.label}>{r.label} · {Array.from(r.bins, n => n / 48).join('、')}</div>)}
    </details>}
    <small>同一张 512 × 512 图，重复扫描 48 次。Worker 每次新建，耗时含启动、复制数据与传回结果。</small>
  </Lab>
}
