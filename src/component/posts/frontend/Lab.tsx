import { Playback } from '../../lab/Playback'
import { useContext, type ReactNode } from 'react'
import { lessonMode } from '../event-loop/lessonMode'
import './browser.css'

export function Lab({ title, kind = '实际运行', children }: { title: string; kind?: string; children: ReactNode }) {
  return <section className="br-lab" aria-label={title} data-knowledge-exclude="" hidden={useContext(lessonMode) === 'read'}>
    <div className="br-head"><strong>{title}</strong><small>{kind}</small></div>
    {children}
  </section>
}

export function Pick<T extends string>({ label, options, value, onPick }: {
  label: string; options: readonly T[]; value: T; onPick: (v: T) => void
}) {
  return <div className="br-row" role="group" aria-label={label}>
    {options.map(o => <button key={o} aria-pressed={value === o} onClick={() => onPick(o)}>{o}</button>)}
  </div>
}

export function Slider({ label, min, max, value, change, step = 1, unit = 'px' }: {
  label: string; min: number; max: number; value: number; change: (n: number) => void; step?: number; unit?: string
}) {
  return <label className="br-slider">{label}
    <input aria-label={label} type="range" min={min} max={max} step={step} value={value}
      aria-valuetext={value + unit} onChange={e => change(e.target.valueAsNumber)} />
    <b>{value}{unit}</b>
  </label>
}

export function Player({ step, setStep, end, label }: {
  step: number; setStep: (i: number) => void; end: number; label: string
}) {
  return <Playback step={step} last={end} label={label} seek={setStep} delay={Math.min(900, 5400 / end)} />
}

export function Stages({ skip = 0, select }: { skip?: number; select?: (name: string) => void }) {
  return <div className="br-stages" aria-label="典型渲染路径">
    {['样式', '布局', '绘制', '合成'].map((stage, i) => {
      const off = skip === 3 ? i < 3 : (skip === 1 && i === 1)
      const content = <>{stage}{off && <small>可复用</small>}</>
      return select ? <button key={stage} aria-label={stage} aria-haspopup="dialog" onClick={() => select(stage)} data-skip={off}>{content}</button>
        : <span key={stage} data-skip={off}>{content}</span>
    })}
  </div>
}
