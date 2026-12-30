import '../../lab/lab.css'
import { useContext, useLayoutEffect, useState, type ReactNode } from 'react'
import { lessonMode, seriesMode } from '../event-loop/lessonMode'
import Button from '../../ui/Button'
import styles from './Reading.module.css'

export function Reading({ children }: { children: ReactNode }) {
  const local = useState(true)
  const [enabled, setEnabled] = useContext(seriesMode) ?? local
  useLayoutEffect(() => {
    if (new URLSearchParams(window.location.search).get('mode') !== 'read') return
    setEnabled(false)
    // A deep link may have scrolled the full static page before the labs collapse.
    const hash = window.location.hash
    if (!hash) return
    const frame = requestAnimationFrame(() => {
      if (window.location.hash === hash) document.getElementById(hash.slice(1))?.scrollIntoView()
    })
    return () => cancelAnimationFrame(frame)
  }, [setEnabled])
  function switchMode(value: boolean) {
    const url = new URL(window.location.href)
    if (value) url.searchParams.delete('mode')
    else url.searchParams.set('mode', 'read')
    window.history.replaceState(window.history.state, '', url)
    setEnabled(value)
  }
  return <lessonMode.Provider value={enabled ? 'interactive' : 'read'}>
    <div className={styles.mode} role="group" aria-label="阅读模式" data-knowledge-exclude>
      <Button aria-pressed={enabled} onClick={() => switchMode(true)}>交互阅读</Button>
      <Button aria-pressed={!enabled} onClick={() => switchMode(false)}>直接阅读</Button>
    </div>
    {children}
  </lessonMode.Provider>
}

export function Experiment({ children }: { children: ReactNode }) {
  return <div className="js-experiment" data-knowledge-exclude="" hidden={useContext(lessonMode) === 'read'}>{children}</div>
}

export function Lab({ title, children, activity, id }: { id?: string; title: string; children: ReactNode; activity?: 'likes' | 'loop' }) {
  return <section id={id} data-lab-anchor={id ? '' : undefined} data-reading-activity={activity} className={'lesson-panel ' + styles.lab} aria-label={title} hidden={useContext(lessonMode) === 'read'} data-knowledge-exclude>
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
