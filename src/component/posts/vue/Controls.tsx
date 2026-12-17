import { useEffect, type ReactNode } from 'react'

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

export function Transport({ step, last, seek, playing, play, label, delay = 850 }: {
  step: number; last: number; seek: (n: number) => void; playing: boolean
  play: (on: boolean) => void; label: string; delay?: number
}) {
  useEffect(() => {
    if (!playing) return
    const timer = window.setTimeout(() => {
      seek(step + 1)
      if (step + 1 >= last) play(false)
    }, delay)
    return () => clearTimeout(timer)
  }, [step, last, delay, playing, play, seek])

  function jump(n: number) {
    play(false)
    seek(n)
  }
  return <div className="vl-transport">
    <button onClick={() => {
      if (step === last) seek(0)
      play(!playing)
    }}>{playing ? '暂停' : step === last ? '重播' : step ? '继续' : '播放'}</button>
    <button aria-label="上一步" disabled={!step} onClick={() => jump(step - 1)}>‹</button>
    <input type="range" aria-label={label} min={0} max={last} value={step} onChange={e => jump(e.target.valueAsNumber)} />
    <button aria-label="下一步" disabled={step === last} onClick={() => jump(step + 1)}>›</button>
  </div>
}
