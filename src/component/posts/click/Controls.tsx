import { useContext, useLayoutEffect, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Link2, Pause, Play, RotateCcw } from 'lucide-react'
import { useClipboardFeedback } from '../../../lib/useClipboardFeedback'
import { lessonMode } from '../event-loop/lessonMode'
import type { usePlayer } from '../algorithm/usePlayer'
import { readReplay, replayUrl, type Replay } from './replay'
import { session, type Session } from './session'
import './click.css'

export function Story({ children }: { children: ReactNode }) {
  const { search, state } = useLocation()
  const [entry, enter] = useState<Session>({ ready: false })
  // Keep the static HTML identical on direct visits, including shared links.
  useLayoutEffect(() => {
    const origin: unknown = state?.clickFrom
    const back = origin === 'js' ? 'JavaScript' : origin === 'browser' ? '浏览器' :
      origin === 'vue' || origin === 'update' ? 'Vue' : undefined
    enter({ replay: readReplay(search), back, ready: true })
  }, [search, state])
  return <session.Provider value={entry}>{children}</session.Provider>
}

export function Lab({ title, children, extra = '' }: { title: string; children: ReactNode; extra?: string }) {
  return <section aria-label={title} className={'cs-lab ' + extra} data-knowledge-exclude=""
    hidden={useContext(lessonMode) === 'read'}>{children}</section>
}

export function Source({ children, line, title = '看看这几行代码' }: {
  children: ReactNode; line?: number; title?: string
}) {
  return useContext(lessonMode) === 'read' ? <>{children}</> :
    <details className="cs-source" data-line={line}><summary>{title}</summary>{children}</details>
}

export function Header({ label, replay }: { label: string; replay: Replay }) {
  const { state, copy } = useClipboardFeedback()
  const [url, save] = useState('')
  const { back, replay: entry } = useContext(session)
  const navigate = useNavigate()
  return <>
    <div className="cs-header">
      {back && entry?.lab === replay.lab ?
        <button onClick={() => void navigate(-1)}><ArrowLeft size={15}/>返回 {back} 教程</button> : <small>{label}</small>}
      <button onClick={() => {
        const href = new URL(replayUrl(replay), window.location.origin).href
        save(href)
        void copy(href)
      }}>{state === 'copied' ? <><Check size={15}/>已复制</> : <><Link2 size={15}/>分享这一刻</>}</button>
    </div>
    {state === 'failed' && <label className="cs-copy">请手动复制链接
      <input aria-label="回放链接" readOnly value={url} onFocus={e => e.currentTarget.select()} />
    </label>}
  </>
}

export function Player({ player, label, moment }: { player: ReturnType<typeof usePlayer>; label: string; moment: string }) {
  const { playing, index, last, done, go, toggle } = player
  return <div className="cs-player">
    <button aria-label={playing ? '暂停' : done ? '重播' : '播放'} onClick={toggle}>
      {playing ? <Pause size={17}/> : <Play size={17}/>}
    </button>
    <button disabled={!index} aria-label="上一步" onClick={() => go(index - 1)}><ChevronLeft size={20}/></button>
    <input type="range" aria-label={label} min={0} max={last} value={index} aria-valuetext={moment}
      onChange={e => go(e.currentTarget.valueAsNumber)} />
    <button disabled={done} aria-label="下一步" onClick={() => go(index + 1)}><ChevronRight size={20}/></button>
    <button aria-label="重置" onClick={() => go(0)}><RotateCcw size={16}/></button>
  </div>
}

export function Choices<T extends string>({ label, values, current, select }: {
  label: string; values: readonly T[]; current?: T; select: (value: T) => void
}) {
  return <div className="cs-choices" role="group" aria-label={label}>
    {values.map(value => <button key={value} aria-pressed={current === value} onClick={() => select(value)}>{value}</button>)}
  </div>
}
