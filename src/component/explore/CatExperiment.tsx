import { type PointerEvent } from 'react'
import { eyes } from '../../lib/catMotion'
import { catFrame } from '../../../shared/explore/facts'
import CatFace from '../CatFace'
import type { ViewProps } from './ExperimentView'
import styles from './Explore.module.css'

const clamp = (n: number, limit: number) => Math.max(-limit, Math.min(limit, n))

export default function CatExperiment({ values, experiment, compare, spot, setSpot }: ViewProps) {
  const width = compare ? 184 : 310
  function move(event: PointerEvent<SVGSVGElement>) {
    const matrix = event.currentTarget.getScreenCTM()
    if (!matrix) return
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
    setSpot({ x: clamp(p.x, width / 2 - 9), y: clamp(p.y, 74) })
  }
  return <div className={styles.figures}>
    {(compare ? [experiment.initial, values] : [values]).map((config, index) => {
      const { offset, scale, pose } = catFrame(spot, compare, config)
      const point = { x: 32 + offset / scale, y: 32 + spot.y / scale }
      const label = compare && index === 0 ? '原版' : '实验版'
      return <figure key={label}>
        <svg viewBox={`${-width / 2} -84 ${width} 168`} role="group" tabIndex={0}
          aria-label={label + '小猫，移动光点或使用方向键'} className={styles.cat}
          onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); move(event) }}
          onPointerMove={event => { if (event.pointerType === 'mouse' || event.currentTarget.hasPointerCapture(event.pointerId)) move(event) }}
          onKeyDown={event => {
            const keys: Record<string, number[]> = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }
            const step = keys[event.key]
            if (!step) return
            event.preventDefault()
            setSpot({ x: clamp(offset + step[0], width / 2 - 9), y: clamp(spot.y + step[1], 74) })
          }}>
          <g transform={`scale(${scale}) translate(-32 -32)`}>
            <g transform={`rotate(${pose.rotDeg} 32 32)`}>
              <CatFace pose={pose} />
              {values.guides && [eyes.left, eyes.right].map(x =>
                <circle key={x} cx={x} cy={eyes.y} r={Number(config.radius)} fill="none" stroke="#955510" strokeWidth=".6" strokeDasharray="1 .8" />)}
            </g>
            {values.guides && [eyes.left, eyes.right].map(x => {
              const angle = pose.rotDeg * Math.PI / 180
              return <line key={x} x1={32 + (x - 32) * Math.cos(angle)} y1={32 + (x - 32) * Math.sin(angle)}
                x2={point.x} y2={point.y} stroke="#92cffa" strokeDasharray="2 1.5" strokeWidth=".7" />
            })}
          </g>
          <circle cx={offset} cy={spot.y} r="9" fill="var(--color-mark)" stroke="var(--color-brand)" />
          <circle cx={offset} cy={spot.y} r="3" fill="var(--color-brand)" />
        </svg>
        <figcaption>{label} · {pose.rotDeg.toFixed(1)}°</figcaption>
      </figure>
    })}
  </div>
}
