import { useContext, useId, type ReactNode } from 'react'
import { lessonMode } from '../event-loop/lessonMode'
import { count } from './count'
import './lab.css'

export function Lab({ title, children }: { title: string; children: ReactNode }) {
  return <section className="algo" aria-label={title} data-knowledge-exclude="" hidden={useContext(lessonMode) === 'read'}>
    {children}
  </section>
}

export function Pick<T extends string>({ label, options, value, change }: {
  label: string; options: readonly T[]; value: T; change: (option: T) => void
}) {
  return <div role="group" aria-label={label} className="al-pick">
    {options.map(o => <button key={o} aria-pressed={o === value} onClick={() => change(o)}>{o}</button>)}
  </div>
}

export function Slider({ label, value, change, values, min = 1, max = 100 }: {
  label: string; value: number; change: (value: number) => void; values?: readonly number[]; min?: number; max?: number
}) {
  const id = useId()
  return <label className="al-slider" htmlFor={id}>{label}
    <input type="range" id={id} aria-label={label} aria-valuetext={count(value)}
      min={values ? 0 : min} max={values ? values.length - 1 : max} value={values ? values.indexOf(value) : value}
      onChange={event => {
        const index = event.currentTarget.valueAsNumber
        change(values ? values[index] : index)
      }} />
    <b>{count(value)}</b>
  </label>
}
