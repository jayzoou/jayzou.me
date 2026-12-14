import { useState } from 'react'

export default function Growth() {
  const [n, setN] = useState(10)
  const lines = [
    { name: 'n', value: (x: number) => x, color: '#0d9488' },
    { name: '2n', value: (x: number) => 2 * x, color: '#6366f1' },
    { name: 'n²', value: (x: number) => x * x, color: '#d97706' },
  ]
  return <section className="lesson-panel" aria-label="增长曲线" data-knowledge-exclude="">
    <label>数组长度 {n}&emsp;<input type="range" min="2" max="100" value={n} onChange={e => setN(Number(e.target.value))} /></label>
    <svg viewBox="-4 -5 310 132" width="100%" aria-label="横轴为数组长度，纵轴为操作次数" role="img">
      <path d="M0 0V120H300" fill="none" stroke="currentColor" opacity=".35"/>
      {lines.map(line => <polyline key={line.name} stroke={line.color} strokeWidth="2" fill="none"
        points={Array.from({ length: n + 1 }, (_, x) => [300 * x / n, 120 - 120 * line.value(x) / (n * n)].join(',')).join(' ')} />)}
    </svg>
    <div className="lesson-controls">{lines.map(line => <span key={line.name} style={{ borderBottom: '3px solid ' + line.color }}>{line.name} = {line.value(n)}</span>)}</div>
    <small>横轴从 0 到 {n} 项，纵轴从 0 到 {n * n} 次。两轴随滑杆缩放。</small>
  </section>
}
