import ShareLink from './ShareLink'
import type { LessonId } from '../../../shared/explore/guide'
import { useRef, useSyncExternalStore, type ComponentType } from 'react'
import type { Control, Feature } from '../../../shared/explore/features'
import type { Experiment, Values } from '../../lib/explore/experiment'
import styles from './Explore.module.css'
import type { ViewProps } from './ExperimentView'

function Parameter({ control, value, experiment }: { control: Control; value: Values[string]; experiment: Experiment }) {
  const gesture = useRef<symbol | undefined>(undefined)
  const change = (v: Values[string]) => experiment.run({ type: 'set', values: { [control.key]: v } }, gesture.current)
  if (control.kind === 'switch') return <label className={styles.row}>
    {control.label}<input type="checkbox" checked={Boolean(value)} onChange={event => change(event.target.checked)} />
  </label>
  if (control.kind === 'choice') return <div className={styles.row} role="group" aria-label={control.label}>
    {control.label}<div className={styles.group}>{control.options.map(option =>
      <button type="button" key={option.value} aria-pressed={value === option.value} onClick={() => change(option.value)}>{option.label}</button>)}</div>
  </div>
  return <label className={styles.range}>
    <span>{control.label}</span>
    <input type="range" min={control.min} max={control.max} step={control.step} value={Number(value)} aria-label={control.label}
      onPointerDown={() => { gesture.current = Symbol() }}
      onPointerUp={() => { gesture.current = undefined }} onPointerCancel={() => { gesture.current = undefined }}
      onBlur={() => { gesture.current = undefined }} onKeyDown={() => { gesture.current = undefined }}
      onChange={event => change(event.target.valueAsNumber)} />
    <span>{value}{control.unit}</span>
  </label>
}

export default function Playground({ feature, experiment, view: View, spot, setSpot, steps, resume }: {
  steps?: LessonId[]; resume: () => void
  feature: Feature; view: ComponentType<ViewProps>
} & Omit<ViewProps, 'values' | 'compare'>) {
  const { values, compare, canUndo, canRedo } = useSyncExternalStore(experiment.subscribe, experiment.snapshot)
  return <>
    <div className={styles.stage}><View experiment={experiment} values={values} compare={compare} spot={spot} setSpot={setSpot} /></div>
    <p className={styles.hint}>{feature.hint}</p>
    {feature.controls.map(control => <Parameter key={control.key} control={control} value={values[control.key]} experiment={experiment} />)}
    <div className={styles.actions}>
      <button type="button" disabled={!canUndo} onClick={() => experiment.run({ type: 'undo' })}>撤销</button>
      <button type="button" disabled={!canRedo} onClick={() => experiment.run({ type: 'redo' })}>重做</button>
      <button type="button" onClick={() => experiment.run({ type: 'reset' })}>恢复原版</button>
      <button type="button" aria-pressed={compare} onClick={() => experiment.run({ type: 'set', values: {}, compare: !compare })}>对比原版</button>
    </div>
    <ShareLink data={{ kind: 'feature', feature: feature.id, version: feature.version, values, compare, steps,
      spot: feature.id === 'interactive-cat' ? spot : undefined }} />
    {steps && <button type="button" className={styles.primary} onClick={resume}>继续分享的导览 · {steps.length} 站 →</button>}
  </>
}
