import { useContext, useEffect, useState, type ReactNode } from 'react'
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
  const [playing, play] = useState(false)
  const mode = useContext(lessonMode)
  useEffect(() => {
    if (mode === 'read' || !playing || step >= end) return
    const timer = window.setTimeout(() => {
      setStep(step + 1)
      if (step + 1 >= end) play(false)
    }, Math.min(900, 5400 / end))
    return () => clearTimeout(timer)
  }, [mode, step, end, playing, setStep])
  function jump(n: number) { play(false); setStep(n) }
  return <div className="br-player">
    <button onClick={() => {
      if (step === end) setStep(0)
      play(!playing || step === end)
    }}>{step === end ? '重播' : playing ? '暂停' : '播放'}</button>
    <button aria-label="上一步" disabled={step === 0} onClick={() => jump(step - 1)}>‹</button>
    <input aria-label={label} type="range" value={step} min={0} max={end} onChange={e => jump(e.target.valueAsNumber)} />
    <button aria-label="下一步" disabled={step === end} onClick={() => jump(step + 1)}>›</button>
  </div>
}

export function Stages({ skip = 0, select }: { skip?: number; select?: (name: string, button: HTMLButtonElement) => void }) {
  return <div className="br-stages" aria-label="典型渲染路径">
    {['样式', '布局', '绘制', '合成'].map((stage, i) => {
      const off = skip === 3 ? i < 3 : (skip === 1 && i === 1)
      const content = <>{stage}{off && <small>可复用</small>}</>
      return select ? <button key={stage} aria-label={stage} onClick={e => select(stage, e.currentTarget)} data-skip={off}>{content}</button>
        : <span key={stage} data-skip={off}>{content}</span>
    })}
  </div>
}
