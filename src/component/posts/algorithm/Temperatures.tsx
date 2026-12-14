import { useState } from 'react'

export default function Temperatures() {
  const temps = [23, 21, 22, 24]
  const [day, setDay] = useState(0)
  const [pending, setPending] = useState<number[]>([])
  const [message, setMessage] = useState('先记下周一。')
  const last = pending.at(-1)
  function decide(remove: boolean) {
    if (remove && last !== undefined && temps[day] > temps[last]) {
      setPending(pending.slice(0, -1))
      setMessage(`第 ${last + 1} 天等了 ${day - last} 天。再看看还有谁。`)
    } else if (!remove && (last === undefined || temps[day] <= temps[last])) {
      setPending([...pending, day])
      setDay(day + 1)
      setMessage(day === temps.length - 1 ? '周四还没等到升温。' : '新的一天到了。')
    } else setMessage(remove ? '还没有超过它的温度。' : '今天更暖，先划掉等到升温的那天。')
  }
  return <section className="lesson-panel" aria-label="等待升温" data-knowledge-exclude="">
    <p>{day < temps.length ? `第 ${day + 1} 天，${temps[day]} 度` : '四天结束'}。还在等的日期有 {pending.map(i => `第 ${i + 1} 天（${temps[i]} 度）`).join('、') || '无'}</p>
    <div className="lesson-controls">
      <button disabled={day === temps.length || last === undefined} onClick={() => decide(true)}>划掉最后一天</button>
      <button disabled={day === temps.length} onClick={() => decide(false)}>记下今天</button>
      <button onClick={() => { setDay(0); setPending([]); setMessage('先记下周一。') }}>重来</button>
    </div>
    <p role="status">{message}</p>
  </section>
}
