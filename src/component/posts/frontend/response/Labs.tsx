import { useContext, useEffect, useRef, useState, type MouseEvent } from 'react'
import { lessonMode } from '../../event-loop/lessonMode'
import { Lab, Pick } from '../Lab'
import ArticleHandoff from '../../../explore/ArticleHandoff'
import { calculate, ms, useTimings, type Entry } from './timing'
import s from './Labs.module.css'

function Breakdown({ entry, longest }: { entry: Entry; longest: number }) {
  return <div className={s.breakdown}>
    <div className={s.track} aria-hidden="true">
      <div style={{ width: entry.duration / longest * 100 + '%' }}>
        <i style={{ flex: entry.input }} /><i style={{ flex: entry.work }} /><i style={{ flex: entry.presentation }} />
      </div>
    </div>
    <div className={s.parts}>
      <span>输入延迟<b>{ms(entry.input)}</b></span>
      <span>事件处理<b>{ms(entry.work)}</b></span>
      <span>呈现延迟<b>约 {ms(entry.presentation)}</b></span>
    </div>
  </div>
}

function TimingNote({ supported }: { supported?: boolean }) {
  return <small>{supported === false
    ? '当前浏览器不提供 Event Timing，只显示页面自己记下的时刻。'
    : '浏览器异步上报。未收到记录时留空，短于 16 ms 的事件可能不会上报。总时长按 8 ms 取整，呈现延迟按差值估算，负值显示为 0。'}</small>
}

const cases = ['甲', '乙', '丙', '对照'] as const
type Case = typeof cases[number]
const explanations = {
  甲: '先在 click 里计算约 160 ms，再展开菜单。看事件处理这一段。',
  乙: '先展开菜单，再让帧回调计算约 160 ms。DOM 改得早，绘制还得等。',
  丙: '定时器等约 160 ms 才展开菜单。用等待模拟取数据，没有发出网络请求。',
  对照: '直接展开同一份菜单，省去额外的计算和等待。',
}
type Run = { name: Case; stamp: number; began: number; opened: number; frameWork?: number }

function Cases() {
  const [choice, select] = useState<Case>('甲')
  const [runs, record] = useState<Run[]>([])
  const [revealed, reveal] = useState(false)
  const [topic, choose] = useState('全部')
  const panel = useRef<HTMLDivElement>(null)
  const pending = useRef<(() => void) | null>(null)
  const { button, find, remember, supported } = useTimings()
  useEffect(() => () => pending.current?.(), [])

  function reset() {
    pending.current?.()
    pending.current = null
    if (panel.current) panel.current.hidden = true
    button.current?.setAttribute('aria-expanded', 'false')
    reveal(false)
    choose('全部')
  }

  function filter(event: MouseEvent<HTMLButtonElement>) {
    const menu = panel.current
    const trigger = event.currentTarget
    if (!menu || pending.current) return
    if (!menu.hidden) { reset(); return }
    const stamp = event.nativeEvent.timeStamp
    const began = performance.now() - stamp
    remember(choice, stamp)
    function finish(opened: number, frameWork?: number) {
      pending.current = null
      const result = { name: choice, stamp, began, opened, frameWork }
      record(old => [result, ...old.filter(r => r.name !== choice)])
    }
    function open() {
      if (!menu) return
      menu.hidden = false
      trigger.setAttribute('aria-expanded', 'true')
      const opened = performance.now() - stamp
      if (choice === '乙') {
        const id = requestAnimationFrame(() => {
          const start = performance.now()
          calculate()
          finish(opened, performance.now() - start)
        })
        pending.current = () => cancelAnimationFrame(id)
      } else finish(opened)
    }
    if (choice === '甲') calculate()
    if (choice === '丙') {
      const id = window.setTimeout(open, 160)
      pending.current = () => clearTimeout(id)
    } else open()
  }

  const latest = runs[0]
  const longest = Math.max(1, ...runs.map(run => find('click', run.stamp)?.duration ?? 0))
  return <Lab title="同一个筛选菜单" kind="本机运行 · 模拟计算和等待">
    <Pick label="列表版本" options={cases} value={choice} onPick={name => { reset(); select(name) }} />
    <div className={s.list}>
      <div className={s.head}><span>文章列表 · {topic}</span>
        <button type="button" className="br-action" onClick={filter} ref={button} aria-expanded="false">筛选</button>
      </div>
      <div hidden ref={panel}>
        <Pick label="文章类别" options={['全部', '前端开发', 'AI 应用']} value={topic} onPick={choose} />
      </div>
      {topic !== 'AI 应用' && <div>我已经写了 await，为什么页面还是卡住了？</div>}
      {topic !== '前端开发' && <div>资料能全部放进上下文，还需要检索吗？</div>}
    </div>
    <div className={s.note} role="status">{!latest ? '选一个版本，点「筛选」。' :
      '最近一次是「' + latest.name + '」。' + (revealed ? '下方每版保留最近一次。' : '时间花在回调里，还是别的地方？')}</div>
    {latest && <button type="button" aria-expanded={revealed} onClick={() => reveal(!revealed)}>
      {revealed ? '收起记录' : '查看记录和原因'}
    </button>}
    {revealed && <>
      <div className={s.note}>从各自的 click 时间戳算起。色条共用刻度，最长的一次占满整行。</div>
      {runs.map(run => {
        const entry = find('click', run.stamp)
        return <section className={s.run} key={run.name} aria-label={run.name + '的记录'}>
          <div className={s.head}><strong>版本 {run.name}</strong><span>click 总时长 {entry ? ms(entry.duration) : '—'}</span></div>
          {entry && <Breakdown entry={entry} longest={longest} />}
          <div className={s.times}><span>进入回调 {ms(run.began)}</span><span>展开 DOM {ms(run.opened)}</span></div>
          {run.frameWork !== undefined && <div>帧回调里的计算用了 {ms(run.frameWork)}</div>}
          <div className={s.reason}>{explanations[run.name]}</div>
        </section>
      })}
      <TimingNote supported={supported} />
    </>}
    {latest && <div className="br-row"><button type="button" onClick={() => { reset(); record([]) }}>清空重试</button></div>}
  </Lab>
}

const plans = ['按下时计算', '跳过计算'] as const
type Mark = { name: string; stamp: number; entered: number; spent: number }

function Press() {
  const { button, find, remember, supported } = useTimings()
  const [plan, select] = useState<typeof plans[number]>('按下时计算')
  const [marks, show] = useState<Mark[]>([])
  const sequence = useRef<Mark[]>([])
  function capture(event: MouseEvent<HTMLButtonElement>) {
    const name = event.type
    const stamp = event.nativeEvent.timeStamp
    if (name === 'pointerdown' || (name === 'click' && event.detail === 0)) sequence.current = []
    const start = performance.now()
    remember(name, stamp)
    if (plan === '按下时计算' && name === 'pointerdown') calculate()
    sequence.current.push({ name, stamp, entered: start - stamp, spent: performance.now() - start })
    if (name === 'click') {
      show(sequence.current)
      sequence.current = []
    }
  }
  const longest = Math.max(1, ...marks.map(m => find(m.name, m.stamp)?.duration ?? 0))
  return <Lab title="一次按下，几条记录？" kind="本机运行 · 真实输入事件">
    <Pick label="按下时做什么" options={plans} value={plan} onPick={v => { select(v); show([]); sequence.current = [] }} />
    <div className="br-row">
      <button type="button" className="br-action" ref={button} onPointerDown={capture} onPointerUp={capture}
        onPointerCancel={() => { sequence.current = [] }} onClick={capture}>点一下试试</button>
    </div>
    <div role="status" className={s.note}>{marks.length ? '这一轮收到了 ' + marks.length + ' 个事件。' : '先轻点，下一次按住半秒再松开。'}</div>
    {marks.map((m, i) => {
      const entry = find(m.name, m.stamp)
      return <section key={i} className={s.run} aria-label={m.name}>
        <div className={s.head}><strong>{m.name}</strong><span>总时长 {entry ? ms(entry.duration) : '—'}</span></div>
        <div className={s.times}><span>事件起点 +{ms(m.stamp - marks[0].stamp)}</span><span>交互编号 {entry?.id || '—'}</span></div>
        {entry && <Breakdown entry={entry} longest={longest} />}
        <div className={s.times}><span>等到本页回调 {ms(m.entered)}</span><span>回调内计算 {ms(m.spent)}</span></div>
      </section>
    })}
    <TimingNote supported={supported} />
  </Lab>
}

function Handoff() {
  const [connected, set] = useState(false)
  const [lit, notify] = useState(false)
  return <Lab title="标题接管" kind="本机运行 · 独立 React 根节点">
    <ArticleHandoff title="按钮已经出现在屏幕上了，为什么点了还要等？"
      connected={connected} change={set} lit={lit} notify={notify} />
  </Lab>
}

export function ResponseLab({ experiment }: { experiment: 'cases' | 'press' | 'handoff' }) {
  if (useContext(lessonMode) === 'read') return null
  if (experiment === 'handoff') return <Handoff />
  return experiment === 'cases' ? <Cases /> : <Press />
}
