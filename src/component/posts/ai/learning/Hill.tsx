import { useState } from 'react'
import { downhill, landscape, practice, type Point } from '../../../../lib/lab/catDoor'
import { Panel, Still } from './Pictures'
import s from './Learning.module.css'

const fixed = practice(false)
const mixed = practice(true)
const x = (red: number) => 100 + 25 * red
const y = (blue: number) => 100 - 25 * blue
const xy = (r: number, b: number) => x(r).toFixed(1) + ',' + y(b).toFixed(1)
const colors = ['#885353', '#885f4b', '#816c4a', '#657250', '#466b5e', '#30615c', '#235659', '#174348']
const levels = [1.9, 1.6, 1.3, 1, 0.75, 0.5, 0.3, 0.16]

// In the fixed workbook, moving along (+red, -blue) helps every example.
// With balanced seats the minimum is at the origin and loss increases along each ray.
function contour(level: number, balanced: boolean) {
  if (balanced && level < Math.log(2)) return ''
  let path = balanced ? 'M' : 'M200 0L'
  for (let i = 0; i <= 40; i++) {
    const angle = Math.PI * i / 20
    const r = balanced ? Math.cos(angle) : 1
    const b = balanced ? Math.sin(angle) : -1
    const mid = balanced ? 0 : 4 - i / 5
    let hi = balanced ? 4 / Math.max(Math.abs(r), Math.abs(b)) : 4 - Math.abs(mid)
    let lo = balanced ? 0 : -hi
    for (let n = 0; n < 12; n++) {
      const d = (lo + hi) / 2
      const loss = landscape(balanced ? mixed : fixed, mid + d * r, mid + d * b).loss
      if ((loss < level) === balanced) lo = d
      else hi = d
    }
    path += xy(mid + hi * r, mid + hi * b) + ' '
  }
  return path + (balanced ? 'Z' : 'H200Z')
}

const surfaces = [false, true].map(balanced => levels.map(level => contour(level, balanced)))
function walk(balanced: boolean, red: number, blue: number) {
  const rows = balanced ? mixed : fixed
  const points = [landscape(rows, red, blue)]
  for (let n = 1; n <= 10; n++) points.push(downhill(rows, points[n - 1]))
  return points
}
const paths = [walk(false, -2, 2), walk(false, 2, 3)]
const workbooks = [walk(false, 0, 0), walk(true, 0, 0)]

function MapPlot({ trail, balanced = false, mini = false, trial }: { trail: Point[]; balanced?: boolean; mini?: boolean; trial?: number }) {
  const p = trail[trail.length - 1]
  return <svg className={s.map} role="img" viewBox={mini ? '0 0 200 200' : '-28 -8 244 234'}
    aria-label={balanced ? '轮换座位，中心最低，起点就是最低点' : mini
      ? '固定座位，从中心向右下走，红的权重增大，蓝的权重减小'
      : '红的权重往右增大，蓝的权重往上增大。朝右下走，损失变小'}>
    <rect width="200" height="200" fill="#754158" />
    {surfaces[Number(balanced)].map((path, i) => path && <path key={i} d={path} fill={colors[i]} stroke="#ffffff44" strokeWidth=".6" />)}
    <path d="M0 100H200M100 0V200" stroke="#fff8" strokeDasharray="3 4" />
    {!mini && <g fill="currentColor" fontSize="14" textAnchor="middle">
      <text x="100" y="218">红的权重 →</text><text y="218">−4</text><text x="198" y="218">4</text>
      <text x="-15" y="12">4</text><text x="-15" y="200">−4</text>
      <text transform="translate(-11 100) rotate(-90)">蓝的权重 →</text>
      <text x="29" y="20">损失高</text><text x="171" y="187">损失低</text>
    </g>}
    <polyline points={trail.map(t => xy(t.red, t.blue)).join(' ')} fill="none" stroke="white" strokeWidth={mini ? 4 : 2} />
    {trail.map((t, i) => <circle key={i} cx={x(t.red)} cy={y(t.blue)} r="3" fill="white" />)}
    {trial !== undefined && <path transform={`translate(${x(p.red)} ${y(p.blue)}) rotate(${[180, 0, 90, -90][trial]})`}
      d="M7 -1.6H14V-5L22 0L14 5V1.6H7Z" fill="#ffcf78" stroke="#342508" strokeWidth="1.1" />}
    <circle cx={x(p.red)} cy={y(p.blue)} r={mini ? 10 : 6} stroke="#172926" strokeWidth={mini ? 4 : 2} fill="#ffcf78" />
  </svg>
}

const probes = [
  ['红 −0.1', -0.1, 0], ['红 +0.1', 0.1, 0],
  ['蓝 −0.1', 0, -0.1], ['蓝 +0.1', 0, 0.1],
] as const

export function Hill() {
  const [path, swap] = useState(0)
  const [step, seek] = useState(0)
  const [trial, probe] = useState<number>()
  const points = paths[path]
  const p = points[step]
  const prev = points[step - 1]
  const choice = trial === undefined ? null : probes[trial]
  const test = choice && landscape(fixed, p.red + choice[1], p.blue + choice[2])
  function go(n: number) {
    probe(undefined)
    seek(n)
  }
  return <>
    <Still>
      <MapPlot trail={paths[0]} />
      <small>白点从左上出发，金点是第 10 步。每走一步都在新位置重新算方向。</small>
    </Still>
    <Panel title="沿着损失下坡">
      <div className={s.head}><strong>第 {step} 步</strong><span>平均损失 <b>{p.loss.toFixed(3)}</b></span></div>
      <div className={s.hillside}>
        <MapPlot trail={points.slice(0, step + 1)} trial={trial} />
        <div className={s.probes}>
          <div className={s.head}><span>红 {p.red.toFixed(2)}</span><span>蓝 {p.blue.toFixed(2)}</span></div>
          <small>箭头只指试探方向，试完自动撤回。</small>
          <div className={s.pair}>
            {probes.map(([name], i) => <button type="button" key={name} aria-pressed={trial === i}
              onClick={() => probe(i)}>{name}</button>)}
          </div>
        </div>
      </div>
      <div className={s.feedback} aria-live="polite">
        {test && choice ? <>{choice[0]}，损失 {p.loss.toFixed(4)} → {test.loss.toFixed(4)}。
          <b data-pass={test.loss < p.loss}>{test.loss < p.loss ? '这边低。' : '这边高。'}</b></> :
          prev ? <>红{p.red < prev.red ? '减' : '加'} {Math.abs(prev.red - p.red).toFixed(2)}，蓝{p.blue < prev.blue ? '减' : '加'} {Math.abs(prev.blue - p.blue).toFixed(2)}。损失 {prev.loss.toFixed(3)} → {p.loss.toFixed(3)}。</>
            : <>把红和蓝各试一次。哪边能少扣分？</>}
      </div>
      <div className={s.actions}>
        <button type="button" className={s.primary} disabled={step === points.length - 1} onClick={() => go(step + 1)}>下坡一步</button>
        <button type="button" onClick={() => { swap(1 - path); go(0) }}>换个起点</button>
        <button type="button" onClick={() => go(0)}>重走</button>
      </div>
      <small>用当前位置的坡度走，最多 10 步。</small>
    </Panel>
  </>
}

export function Workbook() {
  return <div className={s.still} role="group" aria-label="只看坐垫" data-knowledge-exclude>
    <small>从两个 0 出发，金点是第 10 步的位置。</small>
    <div className={s.workbook}>
      {workbooks.map((points, i) => <div key={i}>
        <MapPlot trail={points} balanced={i === 1} mini />
        <div>{i ? '轮换' : '固定'} · {points[10].correct} / 24</div>
      </div>)}
    </div>
  </div>
}
