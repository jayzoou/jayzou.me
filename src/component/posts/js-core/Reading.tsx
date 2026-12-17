import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react'
import styles from './Reading.module.css'

const Interactive = createContext(true)

export function Reading({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(true)
  useLayoutEffect(() => {
    setEnabled(new URLSearchParams(window.location.search).get('mode') !== 'read')
  }, [])
  function switchMode(value: boolean) {
    const url = new URL(window.location.href)
    if (value) url.searchParams.delete('mode')
    else url.searchParams.set('mode', 'read')
    window.history.replaceState(window.history.state, '', url)
    setEnabled(value)
  }
  return <Interactive.Provider value={enabled}>
    <div className="lesson-controls" role="group" aria-label="阅读模式" data-knowledge-exclude>
      <button type="button" aria-pressed={enabled} onClick={() => switchMode(true)}>交互阅读</button>
      <button type="button" aria-pressed={!enabled} onClick={() => switchMode(false)}>直接阅读</button>
    </div>
    {children}
  </Interactive.Provider>
}

export function Lab({ title, children, activity }: { title: string; children: ReactNode; activity?: 'likes' | 'loop' }) {
  return <section data-reading-activity={activity} className={'lesson-panel ' + styles.lab} aria-label={title} hidden={!useContext(Interactive)} data-knowledge-exclude>
    <strong>{title}</strong>
    {children}
  </section>
}

export function Results({ rows }: { rows: readonly (readonly [string, ReactNode])[] }) {
  return <dl className="lesson-trace" aria-live="polite">
    {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
  </dl>
}

export function Choices<T extends string>({ options, value, onChange, label }: {
  options: readonly T[]; value: T; onChange: (choice: T) => void; label: string
}) {
  return <div className="lesson-controls" role="group" aria-label={label}>
    <span>{label}</span>
    {options.map(option => <button type="button" key={option} aria-pressed={option === value}
      onClick={() => onChange(option)}>{option}</button>)}
  </div>
}
