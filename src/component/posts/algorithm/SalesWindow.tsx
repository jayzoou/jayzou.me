import { useState } from 'react'

const firstWeek = [3, 5, 2, 8, 4, 6, 1]

export default function SalesWindow({ maximum = false }: { maximum?: boolean }) {
  const sales = maximum ? firstWeek : firstWeek.slice(0, 6)
  const [step, setStep] = useState(0)
  const right = maximum ? step : step + 2
  const left = Math.max(0, right - 2)
  const candidates: number[] = []
  const removed: string[] = []
  let head = 0
  for (let i = 0; i <= right; i++) {
    removed.length = 0
    if (candidates[head] === i - 3) removed.push(sales[candidates[head++]] + ' 已过期')
    while (head < candidates.length && sales[candidates[candidates.length - 1]] <= sales[i]) {
      removed.push(sales[candidates[candidates.length - 1]] + ' 被 ' + sales[i] + ' 替代')
      candidates.pop()
    }
    candidates.push(i)
  }
  const values = sales.slice(left, right + 1)
  return <section className="lesson-panel" aria-label={maximum ? '最高销售额' : '三天合计'} data-knowledge-exclude="">
    <ol className="algorithm-prices">{sales.map((sale, i) =>
      <li key={i} data-state={i >= left && i <= right ? 'selected' : 'outside'}>{sale}</li>)}</ol>
    <label>{maximum ? '读到第几天' : '窗口起点'}&emsp;<input type="range" min="0" max={sales.length - (maximum ? 1 : 3)}
      value={step} aria-valuetext={`第 ${step + 1} 天`} onChange={e => setStep(Number(e.target.value))}/></label>
    <p role="status">第 {left + 1} 到 {right + 1} 天。
      {maximum ? <>候选为 {candidates.slice(head).map(i => sales[i]).join('、')}。{removed.join('，')} {right >= 2 ? `最高 ${sales[candidates[head]]} 万元` : '还未满三天'}</>
        : <>{left > 0 && `减去 ${sales[left - 1]}，加上 ${sales[right]}。`}{values.join(' + ')} = {values.reduce((a, b) => a + b)} 万元</>}
    </p>
  </section>
}
