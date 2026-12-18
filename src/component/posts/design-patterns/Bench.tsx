import { Playback } from '../../lab/Playback'
import { Fragment, useContext, useState, type ReactNode } from 'react'
import { lessonMode } from '../event-loop/lessonMode'
import './shop.css'

export function Panel({ name, group, children }: { name: string; group: number; children: ReactNode }) {
  return <section className="dp-panel" aria-label={name} data-area={group} data-knowledge-exclude=""
    hidden={useContext(lessonMode) === 'read'}>{children}</section>
}

export function Pick<T extends string>({ label, options, selected, onPick }: {
  label: string; options: readonly T[]; selected: T | undefined; onPick: (item: T) => void
}) {
  return <div className="dp-row" role="group" aria-label={label}>
    {options.map(value => <button key={value} aria-pressed={value === selected} onClick={() => onPick(value)}>{value}</button>)}
  </div>
}

export function Metrics({ items }: { items: [string, ReactNode][] }) {
  return <dl className="dp-metrics">{items.map(([key, value]) =>
    <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
}

export function Flow({ nodes, active = -1 }: { nodes: string[]; active?: number }) {
  return <div className="dp-flow" data-length={nodes.length}>{nodes.map((name, i) =>
    <Fragment key={i}>{i > 0 && <span aria-hidden="true">→</span>}<b data-active={active === i}>{name}</b></Fragment>)}</div>
}

export function Diff({ before, after }: { before: ReactNode; after: ReactNode }) {
  return <div className="dp-diff">
    <div><small>原来</small>{before}</div>
    <div><small>改写后</small>{after}</div>
  </div>
}

// Each replay belongs to its current configuration. Changing the inputs remounts it.
export function Replay({ frames, label }: { frames: { nodes: string[]; active: number; note: string }[]; label: string }) {
  const [index, go] = useState(0)
  const frame = frames[index]
  return <div className="dp-replay" role="group" aria-label={label}>
    <Flow nodes={frame.nodes} active={frame.active} />
    <div className="dp-note" role="status">{frame.note}</div>
    <Playback step={index} last={frames.length - 1} label="回放进度" start={label} seek={go} delay={960} />
  </div>
}
