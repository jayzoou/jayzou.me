import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Lab, Slider } from './Kit'
import { count } from './count'

const sizes = [4, 8, 10, 100, 1000, 10000]

function Footprint({ n, shape }: { n: number; shape: number }) {
  const side = Math.min(n, 100)
  return <svg viewBox={'0 0 ' + side + ' ' + side} aria-hidden>
    <rect width={side} height={side} fill="#ffffff09" />
    {n <= 10 ? Array.from({ length: n * n }, (_, i) => {
      const row = Math.floor(i / n)
      const col = i % n
      const visited = shape === 2 || (shape === 1 ? col <= row : col === 0)
      return <rect key={i} x={col + .06} y={row + .06} width=".88" height=".88" rx=".13" fill={visited ? 'currentColor' : '#ffffff0c'} />
    }) : shape === 1 ? <path d="M0 0L100 100H0Z" fill="currentColor" /> :
      <rect width={shape === 0 ? 1 : 100} height="100" fill="currentColor" />}
  </svg>
}

export function Scale() {
  const [n, set] = useState(4)
  const [paired, pair] = useState(false)
  const values = [n, n * (n + 1) / 2, n * n]
  const rows = n <= 10 ? n : 4
  return <Lab title="放大订单和商品表">
    <Slider label="订单和商品各有" values={sizes} value={n} change={set} />
    <div className="al-ticks">{sizes.map(size => <button key={size} aria-pressed={n === size} onClick={() => set(size)}>{count(size)}</button>)}</div>
    <div className="al-shapes" role="status">
      {['全买第一件', '每件一次', '全部缺货'].map((label, i) => <div key={label}>
        <Footprint n={n} shape={i} />
        {label}<b>{count(values[i])}</b>
      </div>)}
    </div>
    <div className="al-note">编号比较次数 · 按公式计算{n > 10 && '，图形为示意'}</div>
    <div className="al-actions">
      <button aria-expanded={paired} onClick={() => pair(!paired)}>{paired ? '收起拼图' : '三角形有多少格？'}</button>
    </div>
    {paired && <div className="al-puzzle">
      <svg viewBox={`0 0 ${20 * (rows + 1)} ${20 * rows}`} aria-label={`两个相同的阶梯拼成 ${rows} 行 ${rows + 1} 列`} role="img">
        {[0, 1].map(i => <g key={i} fill={i ? '#93caff' : '#86dfbc'}>
          {Array.from({ length: rows * rows }, (_, k) => k % rows <= Math.floor(k / rows) &&
            <rect key={k} x={20 * (k % rows) + 1} y={20 * Math.floor(k / rows) + 1} width="18" height="18" rx="3" />)}
        </g>)}
      </svg>
      <div>复制一份，转半圈，刚好拼成一个长方形。<br />
        {n === rows ? `${rows} 行 × ${rows + 1} 列，取一半就是 ${values[1]} 格。` : '图中用 4 行示意，按所选数量计算。'}
        <strong>{count(n)} × {count(n + 1)} ÷ 2 = {count(values[1])}</strong>
      </div>
    </div>}
  </Lab>
}

export function Multiply() {
  const [[from, n], set] = useState([10, 20])
  const factor = n / from
  return <Lab title="工作量翻几倍">
    <div className="al-caption">数据量&emsp;{count(from)} → {count(n)}<span>浅色轮廓是上一次</span></div>
    <div className="al-bars" role="status">
      {['看一遍', '看两遍', '每项再扫一遍'].map((label, i) => {
        const work = (v: number) => [v, 2 * v, v ** 2][i]
        const times = work(n) / work(from)
        return <div key={label}>
          <div>{label}<span>{count(work(from))} → {count(work(n))}</span><b>×{times}</b></div>
          <div className="al-bar"><i style={{ width: 100 * times / factor ** 2 + '%' }} /><i style={{ width: 100 / factor ** 2 + '%' }} /></div>
        </div>
      })}
    </div>
    <div className="al-actions">
      {[2, 10].map(x => <button key={x} disabled={n * x > 10000} onClick={() => set([n, n * x])}>数据 ×{x}</button>)}
      <button onClick={() => set([10, 10])}>重置</button>
    </div>
    <div className="al-note">条长只比增长倍数，各行从同一起点算起。上限 10,000 项。</div>
  </Lab>
}

const curves = [
  { name: '1', color: '#d8bbff', value: () => 1, tip: '只读第一项。数组再长，也只读一次。' },
  { name: 'log₂ n', color: '#e6d985', value: Math.log2, tip: '二分查找每轮排除约一半。数据翻倍，最坏情况只多一轮。', next: 'binary_search' },
  { name: 'n', color: '#86dfbc', value: (n: number) => n, tip: '从头到尾读一遍，数据翻倍，次数也翻倍。' },
  { name: '2n', color: '#8ac6ff', value: (n: number) => 2 * n, tip: '再读一遍，工作量多了一倍，仍按线性增长。' },
  { name: 'n log₂ n', color: '#f99cbb', value: (n: number) => n * Math.log2(n), tip: '归并排序一层层合并，每层处理全部数据。' },
  { name: 'n²', color: '#ffba75', value: (n: number) => n ** 2, tip: '每条订单都扫完整张表。两边一起翻倍，比较次数变成四倍。' },
  { name: '2ⁿ', color: '#ff877b', value: (n: number) => 2 ** n, tip: '枚举商品的全部子集。每多一件，组合数就翻倍。' },
]

export function Growth() {
  const [shown, set] = useState([2, 5])
  const [n, scale] = useState(10)
  const current = curves[shown[shown.length - 1]]
  // Keep both axes fixed while moving the cursor. Zoom in to compare small inputs.
  const [zoom, magnify] = useState(true)
  const limit = zoom ? 10 : 100
  const peak = Math.max(...shown.map(i => curves[i].value(limit)))
  const x = (v: number) => 10 + (v - 1) / (limit - 1) * 300
  const y = (v: number) => 134 - v / peak * 124
  const format = (v: number) => v > 1e8 ? v.toExponential(2) : count(v)
  const toggle = (i: number) => {
    if (!shown.includes(i)) {
      set([...shown, i])
      if (curves[i].name === '2ⁿ' && !zoom) { magnify(true); scale(Math.min(n, 10)) }
    } else if (shown.length > 1) set(shown.filter(k => k !== i))
  }
  return <Lab title="增长曲线">
    <div className="al-caption">函数值 ↑<span>纵轴上限 {format(peak)}</span></div>
    <svg className="al-plot" viewBox="0 0 320 159" role="img" aria-label="横轴为数据量，纵轴为工作量，移动滑块查看选中曲线的数值">
      {[10, 41, 72, 103, 134].map(v => <path key={v} d={'M10 ' + v + 'h300'} stroke="#ffffff1a" />)}
      <path d={'M' + x(n) + ' 6V134'} stroke="#ffffff88" strokeDasharray="3 3" />
      {shown.map(i => {
        const { name, color, value } = curves[i]
        const points = Array.from({ length: limit }, (_, k) => [x(k + 1), y(value(k + 1))].join(',')).join(' ')
        return <g key={name} onClick={() => set([...shown.filter(k => k !== i), i])} cursor="pointer">
          <title>{name + ' · ' + curves[i].tip}</title>
          <polyline stroke="transparent" strokeWidth="12" fill="none" points={points} />
          <polyline stroke={color} strokeWidth="2" fill="none" points={points} />
          <circle cx={x(n)} cy={y(value(n))} r="3.5" stroke="#252626" fill={color} />
        </g>
      })}
      <g fill="#c7caca" fontSize="10" textAnchor="middle">{[1, limit / 2, limit].map(v => <text key={v} x={x(v)} y={150}>{v}</text>)}</g>
    </svg>
    <div className="al-lines" role="group" aria-label="选择增长曲线">
      {curves.map(({ name, color, value }, i) => <button key={name} aria-label={name} aria-pressed={shown.includes(i)}
        disabled={shown.length === 1 && shown[0] === i} onClick={() => toggle(i)} style={{ color }}>
        {name}{shown.includes(i) && ' = ' + format(value(n))}
      </button>)}
    </div>
    <Slider label="数据量 n" value={n} change={scale} max={limit} />
    <div className="al-note">点曲线名称叠加或隐藏。<button onClick={() => { magnify(!zoom); scale(Math.min(n, 10)) }}>{zoom ? '看 100 项' : '放大前 10 项'}</button></div>
    <div className="al-reading" role="status"><strong style={{ color: current.color }}>{current.name} = {format(current.value(n))}</strong>
      {current.tip}{current.next && <Link to="/posts/algorithm/binary_search/"> 试试二分查找 →</Link>}
    </div>
  </Lab>
}

export function Dimensions() {
  const [m, orders] = useState(100)
  const [n, stock] = useState(100)
  return <Lab title="分别调整两种数据">
    <Slider label="订单 m" values={sizes} value={m} change={orders} />
    <Slider label="商品 n" values={sizes} value={n} change={stock} />
    <div className="al-reading" role="status">
      <strong>最多比较 <b>{count(m * n)}</b> 次</strong>
      逐条找，{count(m)} × {count(n)}。建表后，写 {count(n)} 次，查 {count(m)} 次。
    </div>
  </Lab>
}
