import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Experiment } from '../../js-core/Reading'
import { useTraining } from '../intuition/useTraining'
import type { trainAssistant } from '../../../../lib/lab/checkout'
import s from './Workshop.module.css'

type Run = ReturnType<typeof trainAssistant> & { code: Float64Array[]; readers: Float64Array[]; normal: Float64Array[]; reversed: Float64Array[] }
const worker = () => new Worker(new URL('./instruction.worker.ts', import.meta.url), { type: 'module' })
const session = createContext<ReturnType<typeof useTraining<Run>> | null>(null)

export function Workshop({ children }: { children: ReactNode }) {
  const run = useTraining<Run>(worker)
  return <session.Provider value={run}>{children}</session.Provider>
}

export function Panel({ title, action, children }: {
  title: string; action: string; children: (run: Run) => ReactNode
}) {
  const run = useContext(session)
  const box = useRef<HTMLElement>(null)
  const [open, toggle] = useState(false)
  const result = run?.result
  useLayoutEffect(() => {
    const el = box.current
    if (open && result && el && el.getBoundingClientRect().bottom > innerHeight) {
      el.scrollIntoView({ block: 'center', behavior: 'instant' })
    }
  }, [open, result])
  if (!run) throw new Error('Missing instruction workshop')
  const expanded = open && !!result
  return <Experiment>
    <section ref={box} className={'lesson-panel ' + s.panel} aria-label={title}>
      <div className={s.row}>
        <strong>{title}</strong>
        <button type="button" className={expanded ? undefined : s.primary} disabled={run.status === 'running'}
          aria-expanded={expanded} onClick={() => {
            if (!result) run.start()
            toggle(!expanded)
          }}>
          {expanded ? '收起' : run.status === 'running' ? '本机训练中…' : run.status === 'error' ? '训练中断，重试' : action}
        </button>
      </div>
      {expanded && children(result)}
    </section>
  </Experiment>
}

export function Choices({ label, items, value, change }: {
  label: string; items: string[]; value: number; change: (index: number) => void
}) {
  return <div className={s.choices} role="group" aria-label={label}>
    {items.map((text, i) => <button type="button" key={text} aria-pressed={value === i} onClick={() => change(i)}>{text}</button>)}
  </div>
}
