import { useState } from 'react'
import { Choices, Lab, Results } from './Reading'

function createLike() {
  let count = 0
  return () => ++count
}

const names = { A: '阿橘', B: '芝麻' }

function counters() {
  const a = createLike()
  const b = createLike()
  return { A: a, B: b }
}
const modes = ['每次重建', '共用一个', '各自保存'] as const

export function Counters() {
  const [mode, setMode] = useState<typeof modes[number]>('各自保存')
  const [pair, create] = useState(counters)
  const [values, display] = useState({ A: 0, B: 0 })
  const [ended, end] = useState(false)
  function restart(next: typeof mode) {
    create(counters())
    display({ A: 0, B: 0 })
    setMode(next)
    end(false)
  }
  function hit(id: 'A' | 'B') {
    const counter = mode === modes[0] ? createLike() : mode === modes[1] ? pair.A : pair[id]
    const n = counter()
    display(mode === modes[1] ? { A: n, B: n } : { ...values, [id]: n })
  }
  return <Lab activity="likes" title="两只猫，各点几次">
    <Choices label="计数器" options={modes} value={mode} onChange={restart} />
    <div className="js-path">{(['A', 'B'] as const).map(id => <span key={id}>
      <b>{names[id]} · {values[id]} 赞</b>
      <button onClick={() => hit(id)}>给{names[id]}点赞</button>
    </span>)}</div>
    <p role="status">{mode === modes[0] ? '每点一次都从 0 开始，结果总是 1。' : mode === modes[1] ?
      '两个按钮使用同一个 count。' : ended ? '创建函数已离开调用栈。再点一下，两个闭包仍能访问各自的 count。' : '两只猫各有自己的 like，试试给阿橘多点几次。'}</p>
    <div className="lesson-controls">
      {mode === modes[2] && <button onClick={() => end(!ended)}>{ended ? '收起引用关系' : '看函数返回后'}</button>}
      <button onClick={() => restart(mode)}>重置计数</button>
    </div>
    {ended && <div className="js-source">调用栈 createLike 已返回<br />阿橘的按钮 → like → count = {values.A}<br />芝麻的按钮 → like → count = {values.B}</div>}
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
