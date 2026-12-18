import { PlaybackBar } from '../../lab/Playback'
import { useContext, useLayoutEffect, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, Check, Link2 } from 'lucide-react'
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
  return <PlaybackBar step={player.index} last={player.last} seek={player.go} toggle={player.toggle}
    playing={player.playing} label={label} valueText={moment} reset="重置" />
}

export function Choices<T extends string>({ label, values, current, select }: {
  label: string; values: readonly T[]; current?: T; select: (value: T) => void
}) {
  return <div className="cs-choices" role="group" aria-label={label}>
    {values.map(value => <button key={value} aria-pressed={current === value} onClick={() => select(value)}>{value}</button>)}
  </div>
}
