import { useRef, type PointerEvent } from 'react'
import { curveFrame, from, to } from '../../../shared/explore/facts'
import type { ViewProps } from './ExperimentView'
import styles from './Explore.module.css'

const color = ['var(--color-brand)', '#8fdab0']

export default function CurveExperiment({ values, experiment, compare }: ViewProps) {
  const drag = useRef<{ index: number; id: number; gesture: symbol } | null>(null)
  const vertical = values.axis === 'vertical'
  const { a, b, path } = curveFrame(values)
  function move(event: PointerEvent<SVGCircleElement>) {
    const active = drag.current
    const matrix = event.currentTarget.getScreenCTM()
    if (!active || active.id !== event.pointerId || !matrix) return
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
    const axis = vertical ? 'y' : 'x'
    const fraction = (p[axis] - from[axis]) / (to[axis] - from[axis])
    const value = Math.round(100 * Math.min(1, Math.max(0, active.index ? 1 - fraction : fraction)))
    experiment.run({ type: 'set', values: { [active.index ? 'second' : 'first']: value } }, active.gesture)
  }
  return <figure>
    <svg viewBox="0 0 300 166" aria-label="两个技能节点的贝塞尔曲线">
      {compare && <path d={curveFrame(experiment.initial).path}
        fill="none" stroke="var(--color-muted)" strokeWidth="5" strokeDasharray="5 5" />}
      <path d={path} fill="none" stroke="var(--color-brand)" strokeWidth="2.5" />
      {[from, to].map((p, i) => <g key={i}>
        <circle cx={p.x} cy={p.y} r="6" fill={color[i]} />
        <text x={p.x + (i ? -12 : 12)} y={p.y + (i ? 17 : -11)} textAnchor={i ? 'end' : 'start'}
          fill="var(--color-text)" fontSize="11">{i ? '前端' : '技能图谱'}</text>
      </g>)}
      {values.guides && [a, b].map((p, i) => <g key={i} stroke={color[i]}>
        <line x1={i ? to.x : from.x} y1={i ? to.y : from.y} x2={p.x} y2={p.y} strokeDasharray="3 3" />
        <circle cx={p.x} cy={p.y} r="6" fill="var(--color-bg)" strokeWidth="2" />
        <circle cx={p.x} cy={p.y} r="18" fill="transparent" stroke="none" className={styles.handle}
          onPointerDown={event => {
            event.currentTarget.setPointerCapture(event.pointerId)
            drag.current = { index: i, id: event.pointerId, gesture: Symbol() }
          }}
          onPointerMove={move} onLostPointerCapture={() => { drag.current = null }} />
      </g>)}
    </svg>
    <figcaption>{compare ? '灰虚线为原版 · 橙色为实验版' : `控制点  (${Math.round(a.x)}, ${Math.round(a.y)})  ·  (${Math.round(b.x)}, ${Math.round(b.y)})`}</figcaption>
  </figure>
}
