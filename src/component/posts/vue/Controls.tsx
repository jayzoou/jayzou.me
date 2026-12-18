import '../../lab/lab.css'
import type { ReactNode } from 'react'

export function Lab({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) {
  return <section className={'vue-lab ' + className} aria-label={title} data-knowledge-exclude="">
    {children}
  </section>
}

export function Choices({ options, value, change, label }: {
  options: string[]; value: number; change: (i: number) => void; label: string
}) {
  return <div className="vl-tabs" role="group" aria-label={label}>
    {options.map((text, i) => <button key={text} aria-pressed={value === i} onClick={() => change(i)}>{text}</button>)}
  </div>
}

export function Quantity({ value, change }: { value: number; change: (n: number) => void }) {
  return <div className="vl-qty" role="group" aria-label="购买数量">
    <button aria-label="减少一罐" disabled={value <= 1} onClick={() => change(value - 1)}>−</button>
    <b>{value}</b>
    <button aria-label="增加一罐" className="vl-plus" disabled={value >= 99} onClick={() => change(value + 1)}>＋</button>
  </div>
}
