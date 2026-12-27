import { useContext, useEffect, useRef, useState } from 'react'
import { lessonMode } from '../../event-loop/lessonMode'
import { Lab, Pick, Slider } from '../Lab'
import { deadline, develop, type Snapshot } from './tasks'
import s from './Labs.module.css'

function useRun() {
  const current = useRef<AbortController | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => () => { current.current?.abort(); current.current = null }, [])
  async function start(task: (signal: AbortSignal) => Promise<void>) {
    if (current.current) return
    const controller = new AbortController()
    current.current = controller
    setBusy(true)
    try {
      await task(controller.signal)
    } finally {
      if (current.current === controller) {
        current.current = null
        setBusy(false)
      }
    }
  }
  return { start, busy, stop: () => current.current?.abort() }
}

const retries = ['不重试', '重试一次'] as const

function Queue() {
  const [limit, setLimit] = useState(3)
  const [unit, setUnit] = useState(30)
  const [errors, setErrors] = useState(0)
  const [retry, choose] = useState<typeof retries[number]>('不重试')
  const [data, show] = useState<Snapshot>()
  const { busy, start, stop } = useRun()
  const jobs = data?.jobs ?? []
  return <>
    <fieldset className={s.settings} disabled={busy} onChange={() => show(undefined)}>
      <Slider label="并发上限" min={1} max={10} value={limit} change={setLimit} unit=" 份" />
      <Slider label="耗时基数" min={10} max={100} step={10} value={unit} change={setUnit} unit=" ms" />
      <Slider label="首次失败" min={0} max={50} step={10} value={errors} change={setErrors} unit=" 份" />
      <Pick label="失败处理" options={retries} value={retry} onPick={v => { choose(v); show(undefined) }} />
    </fieldset>
    <div className="br-row">
      <button className="br-action" disabled={busy} onClick={() => start(signal =>
        develop(limit, unit, retry === '重试一次', errors, signal, show))}>开始冲印</button>
      <button disabled={!busy} onClick={stop}>取消剩余</button>
      <button disabled={busy} onClick={() => show(undefined)}>清空</button>
    </div>
    {data ? <>
      <div role="status">运行 {data.active} · 峰值 {data.peak} · 已用 {Math.round(data.ms)} ms<br />
        等待 {jobs.filter(j => j.stage === '等待').length} · 退避 {jobs.filter(j => j.stage === '退避').length} ·
        完成 {data.completed.length} · 失败 {jobs.filter(j => j.stage === '失败').length} ·
        已取消 {jobs.filter(j => j.stage === '已取消').length}
      </div>
      <div className={s.grid} aria-label="照片编号和状态">
        {jobs.map(job => <span key={job.id} data-state={job.stage} aria-label={job.id + ' ' + job.stage}>
          {job.id}<b>{{ 等待: '·', 运行: '▶', 退避: '↻', 完成: '✓', 失败: '×', 已取消: '–' }[job.stage]}</b>
        </span>)}
      </div>
      <small>· 等待 ▶ 运行 ↻ 退避 ✓ 完成 × 失败 – 已取消</small>
      <div>最先完成的编号 {data.completed.slice(0, 6).join('、') || '还没有'}</div>
      <div>实际启动 {jobs.reduce((n, j) => n + j.attempts, 0)} 次</div>
    </> : <small>100 份任务按编号排队。时长依次为基数的 3、2、1 倍，循环重复。</small>}
  </>
}

const policies = ['只结束等待', '先取消再补位'] as const
function Race() {
  const { busy, start } = useRun()
  const [policy, select] = useState<typeof policies[number]>('只结束等待')
  const [result, show] = useState<Awaited<ReturnType<typeof deadline>>>()
  return <>
    <fieldset className={s.settings} disabled={busy}>
      <Pick label="超时处理" options={policies} value={policy} onPick={value => { select(value); show(undefined) }} />
    </fieldset>
    <small>前 3 份各 600 ms，后 3 份各 50 ms。每份等到 150 ms 就超时。</small>
    <div className="br-row">
      <button className="br-action" disabled={busy} onClick={() => start(async signal => {
        show(undefined)
        const sample = await deadline(policy === '先取消再补位', signal)
        if (!signal.aborted) show(sample)
      })}>{busy ? '等待底层任务结束…' : '运行六份任务'}</button>
    </div>
    {result && <>
      <div role="status">并发峰值 {result.peak} · 调度结束时还有 {result.left} 份在运行</div>
      <div className={s.events} tabIndex={0}>{result.events.map((entry, i) => <div key={i}>{entry}</div>)}</div>
    </>}
  </>
}

export function PoolLab({ race = false }: { race?: boolean }) {
  if (useContext(lessonMode) === 'read') return null
  return <Lab title={race ? '三个名额，六份任务' : '一百张照片排队冲印'} kind="本机计时 · 模拟请求">
    {race ? <Race /> : <Queue />}
  </Lab>
}
