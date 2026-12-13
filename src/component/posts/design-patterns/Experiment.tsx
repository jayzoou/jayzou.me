import { useState } from 'react'

export type ExperimentStage = 'initial' | 'challenge' | 'compare'
export type ExperimentStep<Action> = { label: string; action: Action }
export type ExperimentRows = readonly (readonly [label: string, value: string])[]

function leadWith(rows: ExperimentRows, label: string): ExperimentRows {
  const first = rows.find(([term]) => term === label)
  return first ? [first, ...rows.filter(row => row !== first)] : rows
}

export default function Experiment<Action>({ label, steps, before, after, compareBy }: {
  label: string
  steps: readonly ExperimentStep<Action>[]
  before: (actions: readonly Action[]) => ExperimentRows
  after?: (actions: readonly Action[]) => ExperimentRows
  compareBy: string
}) {
  const [completed, setCompleted] = useState(0)
  const next = steps[completed]
  const actions = steps.slice(0, completed).map(step => step.action)
  const results = after
    ? [{ title: '改写前', rows: leadWith(before(actions), compareBy) },
      { title: '改写后', rows: leadWith(after(actions), compareBy) }]
    : [{ title: '', rows: before(actions) }]

  return <section className="lesson-panel lesson-experiment" aria-label={label}>
    <div className="lesson-controls">
      <button type="button" onClick={() => setCompleted(count => count === steps.length ? 0 : count + 1)}>
        {next?.label ?? '重跑这组操作'}
      </button>
    </div>
    <div className="lesson-trace" role="status" aria-atomic="true">
      {results.map(({ title, rows }) => <div key={title} role={title ? 'group' : undefined} aria-label={title || undefined}>
        {title && <strong>{title}</strong>}
        <dl>
          {rows.map(([term, value]) => <div key={term}
            className={title && term === compareBy ? 'lesson-experiment-primary' : undefined}>
            <dt>{term}</dt><dd>{value}</dd>
          </div>)}
        </dl>
      </div>)}
    </div>
  </section>
}
