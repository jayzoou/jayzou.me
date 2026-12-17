import { useState } from 'react'
import { Choices, Lab, Results } from './Reading'

function createLikes() {
  let count = 0
  return {
    like: () => ++count,
    reset: () => { count = 0 },
    getCount: () => count,
  }
}

function Counter({ title }: { title: string }) {
  const [counter] = useState(createLikes)
  const [value, setValue] = useState(0)
  return <div className="lesson-controls">
    <button type="button" onClick={() => setValue(counter.like())}>给{title}点赞</button>
    <button type="button" onClick={() => { counter.reset(); setValue(counter.getCount()) }}>重置{title}</button>
    <span role="status">{title} · {value} 赞</span>
  </div>
}

export function Counters() {
  return <Lab activity="likes" title="两篇文章，各点几次">
    <Counter title="作用域" />
    <Counter title="闭包" />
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
