import { memo, useContext, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { lessonMode } from '../../event-loop/lessonMode'
import StreamingMarkdown from '../../../chat/StreamingMarkdown'
import { Pick } from '../Lab'
import { answer } from './answer'
import s from './Labs.module.css'

function Reply({ text, calls }: { text: string; calls?: RefObject<number> }) {
  useLayoutEffect(() => { if (calls) calls.current++ })
  return <div className={s.reply} tabIndex={0} role="region" aria-label="本地回复">
    <StreamingMarkdown text={text} />
  </div>
}
const SavedReply = memo(Reply)
const methods = ['普通组件', 'memo 包裹'] as const
const lengths = ['5 段', '50 段'] as const
const strategies = ['逐片更新', '40 ms 合并', '按帧合并'] as const

function Typing({ size, saved }: { size: number; saved: boolean }) {
  const [draft, setDraft] = useState('')
  const calls = useRef(0)
  const stamp = useRef({ time: 0, previous: 0 })
  const output = useRef<HTMLDivElement>(null)
  const text = answer(size)
  const Component = saved ? SavedReply : Reply
  useLayoutEffect(() => {
    if (!output.current || !stamp.current.previous) return
    const elapsed = performance.now() - stamp.current.time
    const count = calls.current - stamp.current.previous
    output.current.textContent = '本次回复提交 ' + count + ' 次 · 输入到回显提交 ' + elapsed.toFixed(1) + ' ms'
  }, [draft])
  function type(next: string) {
    stamp.current = { time: performance.now(), previous: calls.current }
    setDraft(next)
  }
  return <>
    <Component text={text} calls={calls} />
    <label className="br-search">草稿<input value={draft} maxLength={60} placeholder="在这里打字"
      onChange={e => type(e.target.value)} /></label>
    <div className="br-row">
      <button disabled={draft.length >= 60} onClick={() => type(draft + '字')}>补一个字</button>
      <button disabled={!draft} onClick={() => type('')}>清空草稿</button>
    </div>
    <div>回显 {draft || '空'}</div>
    <div ref={output} role="status">回复已就绪，等待输入。</div>
  </>
}

function Paused() {
  const [mode, select] = useState<typeof methods[number]>('普通组件')
  const [length, resize] = useState<typeof lengths[number]>('50 段')
  return <>
    <Pick label="固定回复长度" value={length} options={lengths} onPick={resize} />
    <Pick label="组件更新" value={mode} options={methods} onPick={select} />
    <Typing key={mode + length} saved={mode === 'memo 包裹'} size={parseInt(length)} />
    <small>只改草稿。记录本次输入时回复组件的布局 Effect 执行次数，切换条件会重开实验。</small>
  </>
}

type Run = { count: number; commits: number; first: number; start: number; gap: number; shown: string }
type Summary = { strategy: string; first: number; total: number; gap: number; count: number; commits: number; correct: boolean }

function Stream({ strategy, size, save }: {
  strategy: string; size: number; save: (result: Summary) => void
}) {
  const [text, setText] = useState('')
  const [draft, edit] = useState('')
  const [failed, fail] = useState(false)
  const state = useRef<Run>({ count: 0, commits: 0, first: 0, start: 0, gap: 0, shown: '' })
  const [finished, finish] = useState(false)
  const visible = useRef<HTMLDivElement>(null)
  const check = useRef<HTMLDivElement>(null)
  const expected = answer(size)
  const elapsed = useRef(0)
  useLayoutEffect(() => {
    let worker: Worker
    let timer: number | undefined
    let frame: number | undefined
    let buffer = ''
    let live = true
    function stop() {
      live = false
      window.clearTimeout(timer)
      if (frame !== undefined) cancelAnimationFrame(frame)
      worker?.terminate()
    }
    function flush() {
      timer = undefined
      frame = undefined
      setText(buffer)
    }
    try {
      worker = new Worker(new URL('./writer.worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = ({ data }: MessageEvent<{ delta: string; sent: number; done: boolean }>) => {
        if (!live) return
        const now = performance.now()
        const sample = state.current
        if (!sample.count) sample.start = now
        sample.count++
        sample.gap = Math.max(sample.gap, now + performance.timeOrigin - data.sent)
        buffer += data.delta
        if (data.done) {
          stop()
          flush()
        } else if (strategy === '逐片更新') flush()
        else if (strategy === '40 ms 合并') timer ??= window.setTimeout(flush, 40)
        else frame ??= requestAnimationFrame(flush)
      }
      worker.onmessageerror = worker.onerror = () => { stop(); fail(true) }
      worker.postMessage(size)
    } catch {
      stop()
      fail(true)
    }
    return stop
  }, [strategy, size])
  useLayoutEffect(() => {
    if (!text || text === state.current.shown) return
    const run = state.current
    run.shown = text
    run.commits++
    elapsed.current = performance.now() - run.start
    if (run.commits === 1) run.first = elapsed.current
    if (run.count === 96 && text.length === expected.length) finish(true)
  }, [text, expected])
  useLayoutEffect(() => {
    if (!finished) return
    const a = visible.current?.querySelector('.chat-markdown')
    const b = check.current?.querySelector('.chat-markdown')
    const { count, commits, first, gap } = state.current
    save({ strategy, count, commits, first, gap, total: elapsed.current, correct: text === expected && !!a && !!b && a.isEqualNode(b) })
  }, [finished, text, expected, strategy, save])
  if (failed) return <div role="alert">无法启动本地发送线程，请停止并重试。</div>
  return <>
    <div ref={visible}>{text ? <SavedReply text={text} /> : <small>等待第一片文字…</small>}</div>
    <label className="br-search">草稿<input value={draft} onChange={e => edit(e.target.value)} placeholder="边输出边输入" /></label>
    {finished && <div hidden ref={check}><StreamingMarkdown text={expected} /></div>}
  </>
}

function Playback() {
  const reading = useContext(lessonMode) === 'read'
  const [length, resize] = useState<typeof lengths[number]>('50 段')
  const [mode, select] = useState<typeof strategies[number]>('逐片更新')
  const [run, start] = useState(0)
  const [busy, setBusy] = useState(false)
  const [record, setRecord] = useState<Summary[]>([])
  const [last, save] = useState<Summary | null>(null)
  useLayoutEffect(() => {
    if (!last) return
    setBusy(false)
    setRecord(old => [last, ...old.filter(item => item.strategy !== last.strategy)])
  }, [last])
  function reset() {
    setBusy(false)
    start(0)
    save(null)
  }
  // The lab stays mounted for its controls and results. Unmounting Stream
  // terminates its worker and cancels any pending flush, without replaying it.
  useLayoutEffect(() => { if (reading) reset() }, [reading])
  const [latest, previous] = record
  const delta = previous ? latest.commits - previous.commits : 0
  return <>
    <Pick label="输出长度" options={lengths} value={length} onPick={n => {
      if (n !== length) { reset(); resize(n); setRecord([]) }
    }} />
    <Pick label="更新策略" options={strategies} value={mode} onPick={n => { reset(); select(n) }} />
    <div className="br-row">
      <button className="br-action" onClick={() => {
        if (busy) reset()
        else { setBusy(true); start(n => n + 1) }
      }}>{busy ? '停止播放' : '播放回复'}</button>
      <button disabled={!run || busy} onClick={reset}>收起回复</button>
    </div>
    <div aria-live="polite">
      {previous && <div className={s.compare}>本机 · {latest.strategy}与{previous.strategy}相比，
        {delta ? `${delta > 0 ? '多' : '少'}提交 ${Math.abs(delta)} 次` : '提交次数相同'}，首批提交
        {Math.abs(latest.first - previous.first) < .05 ? '时间相同' :
          `${latest.first > previous.first ? '晚' : '早'} ${Math.abs(latest.first - previous.first).toFixed(1)} ms`}</div>}
      {record.map(row => <div key={row.strategy} className={s.result}>
        <b>{row.strategy} · {row.count} 片 · {row.commits} 次正文提交</b>
        <details>
          <summary>首批 {row.first.toFixed(1)} ms · 全文 {row.total.toFixed(1)} ms</summary>
          <div>最大送达间隔 {row.gap.toFixed(1)} ms · {row.correct ? '与一次排版相同' : '请核对末尾'}</div>
        </details>
      </div>)}
    </div>
    {!reading && run > 0 && <Stream key={run} size={parseInt(length)} strategy={mode} save={save} />}
    <small>Worker 每 8 ms 尝试发一片。策略切换会停止播放，保留同一长度的记录。更换长度清空记录。</small>
  </>
}

export function Bench({ paused }: { paused: boolean }) {
  return paused ? <Paused /> : <Playback />
}
