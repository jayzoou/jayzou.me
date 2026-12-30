import { useState } from 'react'
import { Choices, Lab, Results } from './Reading'
import { cats as names, counterModes, createCounters, eventLimit } from '../../../../shared/ai/likeLab'
import { verifications } from '../../../../shared/ai/activities'
import { ExperimentButton } from '../../ai/Verification'

const modes = ['每次重建', ...counterModes] as const

export function Counters() {
  const [mode, setMode] = useState<typeof modes[number]>('各自保存')
  const [hit, create] = useState(createCounters)
  const [{ counts: values, events }, display] = useState<ReturnType<typeof hit>>({ counts: verifications.counter.fixed, events: [] })
  const [ended, end] = useState(false)
  function restart(next: typeof mode) {
    create(() => createCounters())
    display({ counts: verifications.counter.fixed, events: [] })
    setMode(next)
    end(false)
  }
  return <Lab id={verifications.counter.labAnchor} activity="likes" title="两只猫，各点几次">
    <Choices label="计数器" options={modes} value={mode} onChange={restart} />
    <div className="js-path">{(['A', 'B'] as const).map(id => <span key={id}>
      <b>{names[id]} · {values[id]} 赞</b>
      <button onClick={() => display(hit(mode, id))}>给{names[id]}点赞</button>
    </span>)}</div>
    <p role="status">{mode === modes[0] ? '每点一次都从 0 开始，结果总是 1。' : mode === modes[1] ?
      '两个按钮使用同一个 count。' : ended ? '创建函数已离开调用栈。再点一下，两个闭包仍能访问各自的 count。' : '两只猫各有自己的 like，试试给阿橘多点几次。'}</p>
    <div className="lesson-controls">
      {mode === modes[2] && <button onClick={() => end(!ended)}>{ended ? '收起引用关系' : '看函数返回后'}</button>}
      <button onClick={() => restart(mode)}>重置计数</button>
    </div>
    {events.length > eventLimit && <small>操作超过 {eventLimit} 步，重置计数后再对照。</small>}
    {mode !== '每次重建' && events.length > 0 && events.length <= eventLimit &&
      <ExperimentButton key={events.length} target={verifications.counter} seed={{ id: 'counter', before: mode, current: mode, events }} />}
    {ended && <div className="js-source">调用栈 createCounter 已返回<br />阿橘的按钮 → like → count = {values.A}<br />芝麻的按钮 → like → count = {values.B}</div>}
  </Lab>
}

export function Life() {
  const [kept, keep] = useState(true)
  const [open, setOpen] = useState(true)
  return <Lab title="哪些地方还引用着点赞函数？">
    <div className="lesson-controls">
      <button onClick={() => setOpen(!open)}>{open ? '移除按钮' : '恢复按钮'}</button>
      <button onClick={() => keep(!kept)}>{kept ? '清除缓存' : '缓存回调'}</button>
    </div>
    <p role="status">{open || kept ? [open && '按钮', kept && '缓存'].filter(Boolean).join('、') + ' → like → count' : '没有可达的引用了，环境有机会被回收。这里只演示引用关系。'}</p>
  </Lab>
}

function sharedCallbacks() {
  const callbacks: (() => number)[] = []
  let i = 0
  for (; i < 3; i++) callbacks.push(() => i)
  return callbacks
}

function separateCallbacks() {
  const callbacks: (() => number)[] = []
  for (let i = 0; i < 3; i++) callbacks.push(() => i)
  return callbacks
}

export function LoopButtons() {
  const [mode, setMode] = useState<'var' | 'let'>('var')
  const [selected, setSelected] = useState<number>()
  const [shared] = useState(sharedCallbacks)
  const [separate] = useState(separateCallbacks)
  const callbacks = mode === 'var' ? shared : separate
  return <Lab activity="loop" title="点的是哪个按钮？">
    <Choices label="循环变量" options={['var', 'let'] as const} value={mode}
      onChange={value => { setMode(value); setSelected(undefined) }} />
    <div className="lesson-controls">
      {callbacks.map((_, i) => <button type="button" key={i} onClick={() => setSelected(i)}>按钮 {i}</button>)}
    </div>
    {selected !== undefined && <Results rows={[
      ['点击', '按钮 ' + selected], ['读取的变量', mode === 'var' ? '三次共用的 i' : '第 ' + (selected + 1) + ' 轮的 i'],
      ['打印结果', callbacks[selected]()],
    ]} />}
  </Lab>
}
