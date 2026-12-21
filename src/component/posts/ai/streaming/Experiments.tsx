import { useLayoutEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { ArrowRight, Check, ChevronRight, CircleStop, Unplug } from 'lucide-react'
import { conversation, followUp, greeting, playback, timing } from '../../../../../shared/ai/streamLab'
import { defaults, type StreamExperiment } from '../../../../../shared/ai/streamState'
import type { LabProps } from '../../../panorama/PanoramaLesson'
import ExperimentPlayer from '../../../panorama/ExperimentPlayer'
import styles from './Stream.module.css'

type Props = LabProps<StreamExperiment>
type Split = StreamExperiment['split']
const splits: [Split, string][] = [['demo', '跨汉字'], ['byte', '每次 1 字节'], ['json', '半条 JSON'], ['all', '整批到达']]
const branches = {
  stop: ['浏览器取消本轮请求', 'Node 发现响应提前关闭', '取消上游请求', '保留气泡，恢复输入'],
  broken: ['上游在传输中断开', '代理销毁未写完的响应', '未收到 [DONE]', '标记中断，可重新生成'],
}
const visible = (s: string) => s ? JSON.stringify(s).slice(1, -1) : '—'

function Replay({ view, change, inspect }: Props) {
  const bytes = useRef<HTMLDetailsElement>(null)
  const { hash } = useLocation()
  useLayoutEffect(() => {
    if (hash === '#stream-bytes' && bytes.current) bytes.current.open = true
  }, [hash])
  const e = view.experiment
  const { moments, tick, moment: m, committed, status, messages, stopped } = playback(e)
  const seek = (i: number) => change({ ...e, tick: i, end: 'pending', phase: 0 })
  const setup = (split: Split, incremental: boolean) => change({ ...e, split, incremental, tick: 4, end: 'pending', phase: 0 })
  const cancellation = view.path === 'cancel'
  const branch = e.end === 'pending' ? undefined : branches[e.end]
  const cursor = cancellation ? 'abort' : m.cursor
  return <>
    <div className={styles.controls}>
      <ExperimentPlayer index={tick} count={moments.length} restart={tick === moments.length - 2 && !stopped} seek={seek} delay={e.split === 'byte' ? 100 : 1050}
        interrupted={stopped} pauseKey={[view.path, view.node, e.split, e.incremental].join('.')}/>
      <button disabled={stopped || tick < 2 || m.done || m.failed}
        onClick={() => change({ ...e, end: 'stop', phase: 0 })}><CircleStop size={15}/>在此停止</button>
      <button disabled={stopped || tick < 3 || m.done || m.failed}
        onClick={() => change({ ...e, end: 'broken', phase: 0 })}><Unplug size={15}/>模拟断流</button>
    </div>
    <div className={styles.scene} aria-live="polite">
      <div>
        <div className={styles.head}><small>聊天窗口</small><strong>{status}</strong></div>
        <div className={styles.user}>{greeting}</div>
        <div className={styles.reply}>{m.text || (stopped || m.failed ? '没有正文' : '等待正文…')}
          {!committed && !stopped && !m.failed && <i/>}</div>
      </div>
      <div>
        <div className={styles.head}><small>{committed || stopped || m.failed ? '下一次追问' : '如果现在停止再追问'}</small>
          <strong>messages × {messages.length}</strong></div>
        {messages.map((message, i) => <div className={styles.message} key={message}>
          <small>{i === 1 ? '助手' : '用户'}</small>{message}</div>)}
        {!committed && <small>这次请求里没有「青梧」。</small>}
      </div>
    </div>
    <div className={styles.hint}>
      <span>{branch ? branch[e.phase] + '。本轮问答不进入历史。' : m.note}</span>
      {stopped || m.failed || m.done
        ? <button onClick={() => change({ ...e, ...resetSplit, tick: defaults.tick })}>回到结束前</button>
        : tick === moments.length - 2 ? <button onClick={() => seek(tick + 1)}>接收 [DONE]<ArrowRight size={14}/></button>
          : <button onClick={() => inspect(cursor)}>查看节点<ArrowRight size={14}/></button>}
    </div>
    {branch && <div className={styles.branch}>
      {branch.map((item, i) => <button key={item} aria-pressed={e.phase === i} onClick={() => change({ ...e, phase: i })}>
        {i + 1} · {item}</button>)}
      <button onClick={() => seek(moments.length - 1)}>对比正常结束</button>
    </div>}
    {cancellation ? <div className={styles.controls}>
      <button onClick={() => change({ ...e, ...resetSplit, tick: 7 })}>只收到「你好」</button>
      <button onClick={() => change({ ...e, ...resetSplit, tick: defaults.tick })}>已收到「你好青梧」</button>
      <small>选一个时刻，再试试上方的停止或断流。</small>
    </div> : <details ref={bytes} id="stream-bytes" data-lab-anchor="" className={styles.more}>
      <summary><ChevronRight size={16}/>拆开字节流 · {splits.find(([id]) => id === e.split)?.[1]} · {m.title}</summary>
      <div className={styles.controls}>
        {splits.map(([id, label]) => <button aria-pressed={id === e.split} key={id}
          onClick={() => setup(id, e.incremental)}>{label}</button>)}
        <label><input type="checkbox" checked={e.incremental} onChange={() => setup(e.split, !e.incremental)}/>流式解码</label>
      </div>
      <div className={styles.controls}>
        {moments.map((item, i) => item.title === '缓冲' ? null : <button key={i} aria-pressed={tick === i}
          onClick={() => seek(i)}>{item.title}</button>)}
      </div>
      <div className={styles.evidence}>
        <div><small>本块字节 · HEX</small><code>{m.hex || '—'}</code></div>
        <div><small>解码后的片段</small><code>{visible(m.decoded)}</code></div>
        <div><small>未派发的缓冲</small><code>{visible(m.buffer)}</code></div>
        <div><small>本块派发的事件</small><code>{m.events.join(' · ') || '—'}</code></div>
      </div>
      <div className={styles.compare}>
        <span>普通 JSON · 整段读<b>{committed ? m.text : '等待完整响应'}</b></span>
        <span>SSE · 读完再画<b>{committed ? m.text : '等待完整响应'}</b></span>
        <span>SSE · 边读边画<b>{m.text || '等待正文'}</b></span>
      </div>
      <small>据真实回复重新分块，仅保留正文与 [DONE]，用同一结束时刻对比显示策略。</small>
    </details>}
  </>
}
const resetSplit = { split: 'demo', incremental: true, end: 'pending', phase: 0 } as const

function Memory({ view, change }: Props) {
  const e = view.experiment
  const result = conversation(e)
  const set = (patch: Partial<StreamExperiment>) => change({ ...e, ...patch })
  return <>
    <div className={styles.controls}>
      {['告诉代号', '第一次追问', '重做第二轮', '再次追问'].map((name, i) =>
        <button key={name} aria-pressed={e.turn === i + 1} onClick={() => set({ turn: i + 1, session: 'A' })}>{i + 1} · {name}</button>)}
      <button onClick={() => set({ session: e.session === 'A' ? 'B' : 'A' })}>切换到会话 {e.session === 'A' ? 'B' : 'A'}</button>
    </div>
    <div className={styles.scene}>
      <div>
        <div className={styles.head}><small>会话 {e.session} · 独立样本</small><strong>省略 {result.omitted} 轮</strong></div>
        <p>{e.session === 'B' ? 'B 是空会话。A 的问答还留在 A。' : e.turn === 1 ? '先告诉助手你的代号。'
          : e.turn === 2 ? '第一轮已成功，检查追问前的两条消息。' : e.turn === 3 ? '只带第二轮之前的历史和原问题。再点「再次追问」核对结果。'
          : e.rollback ? '重做失败，沿用上次答复「青梧」。' : '重做成功，第二轮换成「你的代号是青梧。」'}</p>
        {result.sizes.map((size, i) => <div className={styles.message} key={i}>
          <small>第 {i+1} 轮</small>{size} B · {i < result.omitted ? '省略' : '保留'}</div>)}
        <div className={styles.controls}>
          <button aria-pressed={!e.limit} onClick={() => set({ limit: e.limit ? 0 : 10 })}>{e.limit ? '关闭历史' : '恢复历史'}</button>
          <button aria-pressed={e.rollback} onClick={() => set({ rollback: !e.rollback, turn: 4, session: 'A' })}>{e.rollback ? '让重做成功' : '模拟重做失败'}</button>
        </div>
      </div>
      <div aria-live="polite">
        <div className={styles.head}><small>请求体 · {result.bytes} B</small><strong>messages × {result.messages.length}</strong></div>
        {result.messages.map(({ content, role }, i) => <div key={i} className={styles.message}><small>{role}</small>{content}</div>)}
      </div>
    </div>
    <div className={styles.controls}>
      <label>最多 {e.limit} 轮<input type="range" min={0} max={10} value={e.limit} onChange={event => set({ limit: Number(event.target.value) })}/></label>
      <label>请求预算<select value={e.budget} onChange={event => set({ budget: Number(event.target.value) })}>
        {[96,180,256,49152].map(n => <option value={n} key={n}>{n === 49152 ? '48 KiB' : n + ' B'}</option>)}
      </select></label><small>含 temperature，未设系统提示。</small>
    </div>
  </>
}

function Speed({ view, change }: Props) {
  const e = view.experiment
  const { headers, first, paint, done } = timing(e)
  const points = [headers, first, paint, done]
  return <>
    <div className={styles.controls}>
      <label>网络延迟 {e.latency} ms<input type="range" min={0} max={600} step={10} value={e.latency}
        onChange={event => change({ ...e, latency: Number(event.target.value) })}/></label>
      <label>绘制间隔 {e.paint} ms<input type="range" min={1} max={300} value={e.paint}
        onChange={event => change({ ...e, paint: Number(event.target.value) })}/></label>
      <button aria-pressed={e.buffered} onClick={() => change({ ...e, buffered: !e.buffered })}>{e.buffered ? '恢复逐段转发' : '模拟代理攒到最后'}</button>
    </div>
    <div className={styles.clock} aria-live="polite">
      {['响应头','首段正文','首次绘制','收到 DONE'].map((label, i) => <div key={label}>
        <span>{label}</span><span><i style={{ width: points[i] / 13.4 + '%' }}/></span><b>{points[i]} ms</b></div>)}
    </div>
    <small>模拟时钟 · 固定首段 220 ms、结束 740 ms，再叠加延迟。结束时立即补画。</small>
  </>
}

export default function Experiments(props: Props) {
  return <div className={styles.lab} role="region" aria-label="本地实验">
    {props.view.path === 'speed' ? <Speed {...props}/> : props.view.path === 'memory' ? <Memory {...props}/> : <Replay {...props}/>}
  </div>
}

export function NodeSample({ view, change }: Props) {
  const e = view.experiment
  const { moment: m, status, tick, moments, stopped } = playback(e)
  if (view.path === 'memory') {
    const { messages, bytes } = conversation(e)
    return <div className={styles.sample}>
      <small>当前请求 · {messages.length} 条 · {bytes} B</small>
      {messages.map(({ content, role }, i) => <div key={i}>{role} · {content}</div>)}
      <button onClick={() => change({ ...e, limit: e.limit ? 0 : 10 })}>{e.limit ? '关闭历史' : '恢复历史'}</button>
    </div>
  }
  if (view.path === 'speed') {
    const times = timing(e)
    return <div className={styles.sample}>
      模拟 · 首段 {times.first} ms，绘制 {times.paint} ms，结束 {times.done} ms
      <button onClick={() => change({ ...e, buffered: !e.buffered })}>{e.buffered ? '恢复逐段转发' : '模拟代理攒到最后'}</button>
    </div>
  }
  return <div className={styles.sample}>
    <small>当前回放 · {status}</small>
    <span>{m.text || '等待正文'} · {stopped ? '本轮未保存' : m.note}</span>
    <div className={styles.controls}>
      <button onClick={() => change({ ...e, ...resetSplit, tick: view.path === 'cancel' ? 7 : 4 })}>重新拆包</button>
      {stopped ? <button onClick={() => change({ ...e, end: 'pending', tick: moments.length - 1 })}>对比正常结束</button>
        : !m.done && !m.failed && <>
          <button onClick={() => change({ ...e, tick: tick + 1 })}>下一步回放</button>
          {tick >= 2 && <button onClick={() => change({ ...e, end: 'stop', phase: 0 })}>在此停止</button>}
        </>}
    </div>
    {m.done && <span><Check size={14}/> 下一次问「{followUp}」会带上这轮问答。</span>}
  </div>
}
