import { useState } from 'react'

const prices = [70, 90, 100, 100, 150, 200, 200, 220, 260]
const ranges = [
  { min: 100, max: 200 },
  { min: 200, max: 200 },
  { min: 101, max: 140 },
  { min: 270, max: 300 },
]

const format = (values: readonly number[]) => values.length ? `${values.join('、')} 元` : '没有符合条件的商品'
const position = (index: number) => index < prices.length ? `第 ${index + 1} 件（${prices[index]} 元）` : '列表末尾之后'

export function PriceScan() {
  const [ran, setRan] = useState(false)
  const matches = prices.filter(price => price >= ranges[0].min && price <= ranges[0].max)
  return <section className="lesson-panel" aria-label="逐条筛选价格">
    <p>{format(prices)}</p>
    <div className="lesson-controls"><button type="button" onClick={() => setRan(true)}>逐条筛选 100–200 元</button></div>
    <p role="status">{ran ? `检查 ${prices.length} 件，找到 ${matches.length} 件。${format(matches)}。` : '等待筛选'}</p>
  </section>
}

type Attempt = {
  left: number
  right: number
  candidate: number
  visits: number
  start: number | null
  end: number | null
}

function restartAttempt(visits = 0, start: number | null = null): Attempt {
  return { left: 0, right: prices.length - 1, candidate: prices.length, visits, start, end: null }
}

export function PriceBoundaries() {
  const [range, setRange] = useState(ranges[0])
  const [attempt, setAttempt] = useState(restartAttempt)
  const [hint, setHint] = useState('')
  const { left, right, candidate, visits, start, end } = attempt
  const lower = start === null
  const done = end !== null
  const middle = done ? -1 : Math.floor((left + right) / 2)
  const price = prices[middle]
  const threshold = lower ? range.min : range.max
  const condition = lower ? `大于或等于 ${threshold} 元` : `严格大于 ${threshold} 元`
  const qualifying = lower ? price >= threshold : price > threshold

  function choose(keepMiddle: boolean) {
    if (done) return
    if (keepMiddle !== qualifying) {
      setHint(qualifying
        ? `${price} 元符合「${condition}」。先记下这一件，再看看左侧有没有更早符合条件的。`
        : `${price} 元不符合「${condition}」。左边的价格只会更低或一样，可以一起排除。`)
      return
    }
    setHint('')
    const next = keepMiddle
      ? { ...attempt, right: middle - 1, candidate: middle, visits: visits + 1 }
      : { ...attempt, left: middle + 1, visits: visits + 1 }
    if (next.left <= next.right) setAttempt(next)
    else if (lower) setAttempt(restartAttempt(next.visits, next.candidate))
    else setAttempt({ ...next, end: next.candidate })
  }

  const selected = start !== null && end !== null ? prices.slice(start, end) : []

  return <section className="lesson-panel lesson-experiment" aria-label="逐步寻找价格边界">
    <div className="lesson-controls" role="group" aria-label="选择价格区间">
      {ranges.map(option => <button type="button" key={option.min} aria-pressed={range === option} onClick={() => {
        setRange(option)
        setAttempt(restartAttempt())
        setHint('')
      }}>{option.min === option.max ? `恰好 ${option.min} 元` : `${option.min}–${option.max} 元`}</button>)}
    </div>
    <ol className="algorithm-prices" aria-label="按价格排好的九件商品">
      {prices.map((value, index) => {
        const state = done ? (start !== null && index >= start && index < end ? 'selected' : 'outside')
          : index === middle ? 'middle' : index < left || index > right ? 'outside' : undefined
        return <li key={index} data-state={state}>{value}<span className="sr-only"> 元</span></li>
      })}
    </ol>
    <div role="status" aria-atomic="true">
      {done ? <>
        <p><strong>区间内 {selected.length} 件。</strong> {format(selected)}。</p>
        <p>起点是{position(start ?? prices.length)}，终点在{position(end)}。取起点到终点之前。</p>
        <div className="lesson-trace">
          <div><strong>逐条筛选</strong><p>检查 {prices.length} 件</p></div>
          <div><strong>二分找边界</strong><p>检查 {visits} 次中点</p></div>
        </div>
      </> : <>
        {start !== null && <p>左边界已找到。起点是{position(start)}。</p>}
        <p><strong>找第一个{condition}的商品。</strong> 中点是{position(middle)}。</p>
        <p>待检查第 {left + 1}–{right + 1} 件。{candidate < prices.length ? `已记下${position(candidate)}作为候选。` : '还没记下候选。'}</p>
        {hint && <p className="bench-feedback" data-tone="error">{hint}</p>}
      </>}
    </div>
    <div className="lesson-controls algorithm-price-decisions" role="group" aria-label="选择下一段查找范围">
      <button type="button" aria-disabled={done} onClick={() => choose(true)}>记中点，查左边</button>
      <button type="button" aria-disabled={done} onClick={() => choose(false)}>排除中点，查右边</button>
    </div>
    <div className="lesson-controls algorithm-controls">
      <button type="button" onClick={() => { setAttempt(restartAttempt()); setHint('') }}>重做本组</button>
    </div>
  </section>
}

export function GuessNumber() {
  const [min, setMin] = useState(1)
  const [max, setMax] = useState(15)
  const [result, setResult] = useState('试着用四次以内猜中。')
  const [count, setCount] = useState(0)
  const [won, setWon] = useState(false)
  const target = 11
  function guess(value: number) {
    setCount(count + 1)
    if (value === target) {
      setWon(true)
      setResult(`猜对了，是 ${value}。`)
    } else if (value < target) {
      setMin(value + 1)
      setResult(`${value} 小了，${value} 和它左边的数都可以排除。`)
    } else {
      setMax(value - 1)
      setResult(`${value} 大了，${value} 和它右边的数都可以排除。`)
    }
  }
  return <section className="lesson-panel" aria-label="猜数字">
    <p>从 1 到 15 里猜一个整数。先猜 1 和先猜 8，哪种更快？</p>
    <div className="lesson-controls">
      {Array.from({ length: 15 }, (_, i) => i + 1).map(value =>
        <button key={value} disabled={won || value < min || value > max} onClick={() => guess(value)}>{value}</button>)}
      <button onClick={() => {
        setMin(1)
        setMax(15)
        setCount(0)
        setWon(false)
        setResult('还是同一个数，换个猜法试试。')
      }}>再猜一次</button>
    </div>
    <p role="status">已猜 {count} 次。{result}</p>
  </section>
}
