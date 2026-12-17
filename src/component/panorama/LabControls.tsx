import { useEffect, useState, type ReactNode } from 'react'
import { Pause, Play, RotateCcw } from 'lucide-react'
import styles from './LabControls.module.css'

export function ScenarioSwitch<T extends string>({ label, choices, value, onChange }: {
  label: string; choices: readonly T[]; value: T; onChange: (v: T) => void
}) {
  return <div role="group" aria-label={label} className={styles.switch}>
    {choices.map(item => <button key={item} aria-pressed={item === value} onClick={() => onChange(item)}>{item}</button>)}
  </div>
}

export function ExecutionTimeline({ steps, index, change, paused, compact, limit = steps.length - 1 }: {
  steps: string[]; index: number; change: (step: number) => void; paused?: boolean; compact?: boolean; limit?: number
}) {
  const [playing, play] = useState(false)
  useEffect(() => {
    if (!playing) return
    if (paused || index >= limit) { play(false); return }
    const timer = setTimeout(() => change(index + 1), 1150)
    return () => clearTimeout(timer)
  }, [playing, paused, change, index, limit])
  return <div className={styles.timeline} role="group" aria-label="执行时间线">
    <button aria-label={playing ? '暂停回放' : '播放流程'} onClick={() => {
      if (index >= limit) change(0)
      play(!playing)
    }}>{playing ? <Pause size={15}/> : index >= limit ? <RotateCcw size={15}/> : <Play size={15}/>}</button>
    {compact && <small>自动回放</small>}
    {!compact && steps.map((label,i) => <button key={label} disabled={i>limit} aria-current={index === i ? 'step' : undefined}
      onClick={() => { play(false); change(i) }}><span>{i+1}</span>{label}</button>)}
  </div>
}

export function DataInspector({ items }: { items: [string, ReactNode][] }) {
  return <div className={styles.data} aria-live="polite">{items.map(([label,value]) =>
    <div key={label}><small>{label}</small><div>{value}</div></div>)}</div>
}
