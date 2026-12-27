import { useContext, useLayoutEffect, useRef, useState } from 'react'
import { lessonMode } from '../../event-loop/lessonMode'
import { Lab, Pick } from '../Lab'
import { search, title } from './search'
import s from './Labs.module.css'

type Result = ReturnType<typeof search>
type Run = Result & { start: number; windowed: boolean; thread: string }
const height = 36
const visible = 5
const extra = 2

function List({ run }: { run: Run }) {
  const [top, scroll] = useState(0)
  const { ids, windowed } = run
  const first = windowed ? Math.max(0, top - extra) : 0
  const last = windowed ? Math.min(ids.length, top + visible + extra) : ids.length
  return <>
    <div className={s.caption}>匹配 {ids.length} 条 · 当前挂载第 {first + 1} 到 {last} 行</div>
    <div className={s.viewport} role="region" aria-label="已排序的笔记" tabIndex={0}
      style={{ height: visible * height }}
      onScroll={windowed ? e => scroll(Math.max(0, Math.min(ids.length - visible, Math.floor(e.currentTarget.scrollTop / height)))) : undefined}>
      <div style={{ height: ids.length * height, position: 'relative' }}>
        {ids.slice(first, last).map((id, i) => <div key={id} className={s.row}
          style={{ top: (first + i) * height, height }}>{title(id)}</div>)}
      </div>
    </div>
  </>
}

const threads = ['主线程', 'Worker'] as const
const views = ['全部挂载', '只挂载窗口'] as const

function Bench() {
  const [thread, chooseThread] = useState<typeof threads[number]>('主线程')
  const [view, chooseView] = useState<typeof views[number]>('全部挂载')
  const [run, setRun] = useState<Run | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const worker = useRef<Worker | null>(null)
  const container = useRef<HTMLDivElement>(null)
  const [history, setHistory] = useState<string[][]>([])

  useLayoutEffect(() => () => worker.current?.terminate(), [])
  useLayoutEffect(() => {
    if (!run || !container.current) return
    const elapsed = performance.now() - run.start
    const rows = container.current.getElementsByClassName(s.row).length
    const entry = [run.thread + (run.windowed ? ' · 窗口' : ' · 全部'), run.cost.toFixed(1), elapsed.toFixed(1), String(rows)]
    setHistory(prev => [entry, ...prev.filter(row => row[0] !== entry[0])])
  }, [run])

  function startSearch() {
    const start = performance.now()
    const windowed = view === '只挂载窗口'
    setError(false)
    function finish(result: Result) {
      setRun({ ...result, start, thread, windowed })
      setBusy(false)
    }
    if (thread === '主线程') {
      finish(search('re'))
      return
    }
    function fail() {
      worker.current?.terminate()
      worker.current = null
      setBusy(false)
      setError(true)
    }
    setBusy(true)
    try {
      const instance = new Worker(new URL('./search.worker.ts', import.meta.url), { type: 'module' })
      worker.current = instance
      instance.onmessage = ({ data }: MessageEvent<Result>) => {
        instance.terminate()
        worker.current = null
        finish(data)
      }
      instance.onerror = fail
      instance.onmessageerror = fail
      instance.postMessage('re')
    } catch {
      fail()
    }
  }

  return <>
    <div className={s.picks}>
      <Pick label="筛选和排序" options={threads} value={thread} onPick={chooseThread} />
      <Pick label="列表渲染" options={views} value={view} onPick={chooseView} />
    </div>
    <div className="br-row">
      <button className="br-action" onClick={startSearch} disabled={busy}>{busy ? '计算中…' : '搜索 re'}</button>
      <button disabled={busy} onClick={() => { setRun(null); setHistory([]); setError(false) }}>清空记录</button>
    </div>
    {error && <div role="alert">Worker 运行失败，请重试或换用主线程。</div>}
    <div className={s.log} aria-live="polite">
      <div className={s.bench}><span>已测组合</span><span>计算 ms</span><span>到提交 ms</span><span>行数</span></div>
      {history.map(row => <div key={row[0]} className={s.bench}>
        {row.map((cell, i) => <span key={i}>{cell}</span>)}
      </div>)}
    </div>
    <small>每种组合保留最近一次，最新在上。行数取自列表首次提交。每次选用 Worker 都会新建一个。</small>
    <div ref={container}>
      {run && <List key={run.start} run={run} />}
    </div>
  </>
}

export function WindowLab() {
  if (useContext(lessonMode) === 'read') return null
  return <Lab title="同一批结果，挂载多少行" kind="本机运行 · 无模拟开销">
    <Bench />
  </Lab>
}
