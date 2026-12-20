import { ArrowRight, ArrowUpRight, ChevronDown, Fish, PawPrint } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import type { CatAction } from '../../shared/deskCat'
import { timelinePath } from '../lib/pageRoutes'
import { useActivity } from '../lib/useActivity'
import { useCatInteraction } from '../lib/useCatInteraction'
import { useHydrated } from '../lib/useHydrated'
import DeskCat, { type DeskActivity } from './DeskCat'
import { ActivityDot, CodexStatus } from './ActivityStatus'
import { activityIcons } from './activityIcons'
import s from './HomeActivity.module.css'

const deskTitle = '阿橘 & jay 的日常'
const date = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', timeZone: 'Asia/Shanghai' })

function When({ at, now }: { at: number; now: number }) {
  const minutes = Math.floor((now - at) / 60_000)
  const iso = new Date(at).toISOString()
  const label = minutes < 0 || minutes >= 1440 ? date.format(at)
    : minutes < 1 ? '刚刚' : minutes < 60 ? minutes + ' 分钟前' : Math.floor(minutes / 60) + ' 小时前'
  return <time dateTime={iso}>{label}</time>
}

function CatControls({ open, working, listening, activity }: {
  open: boolean; working: boolean; listening: boolean; activity: DeskActivity
}) {
  const cat = useRef<SVGSVGElement>(null)
  const [attention, setAttention] = useState<CatAction>()
  const { target, hint, mood, active, playing, play, message } = useCatInteraction(open || !!attention)
  const ready = useHydrated()
  const state = playing ? 'playing' : 'hint'

  function look(action: CatAction, pointer: string) {
    if (pointer === 'mouse' && window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
      setAttention(action)
    }
  }

  function feed(button: HTMLButtonElement) {
    if (playing) return
    // Start the flight at the icon even when the touch target is wider.
    const matrix = cat.current?.getScreenCTM()
    if (matrix) {
      const icon = button.querySelector('svg')?.getBoundingClientRect()
      const rect = icon?.width ? icon : button.getBoundingClientRect()
      const center = new DOMPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
      const start = center.matrixTransform(matrix.inverse())
      cat.current?.style.setProperty('--fish-start', start.x + 'px, ' + start.y + 'px')
    }
    play('feed')
  }

  return <div className={s.play} ref={target} role="group" aria-label="和阿橘玩">
    <div className={s.bubble} role="status" aria-atomic="true">{hint ? <span aria-hidden>{message}</span> : message}</div>
    <button className={s.portrait} type="button" disabled={!ready} aria-disabled={playing}
      aria-label="摸摸阿橘的头" onClick={() => play('pet')}>
      <DeskCat ref={cat} attention={mood ? undefined : attention} open={open} working={working} listening={listening}
        activity={activity} mood={mood} hint={hint} />
    </button>
    <div className={s.actions}>
      <button type="button" disabled={!ready} aria-disabled={playing} data-state={active === 'pet' ? state : undefined}
        onPointerEnter={event => look('pet', event.pointerType)} onPointerLeave={() => setAttention(undefined)}
        aria-label="摸一摸阿橘" onClick={() => play('pet')}>
        <span><PawPrint className={s.paw} size={16} aria-hidden />摸一摸</span>
      </button>
      <button type="button" disabled={!ready} aria-disabled={playing} data-state={active === 'feed' ? state : undefined}
        onPointerEnter={event => look('feed', event.pointerType)} onPointerLeave={() => setAttention(undefined)}
        aria-label="给阿橘一条小鱼干" onClick={event => feed(event.currentTarget)}>
        <span><Fish className={s.fish} size={17} aria-hidden />喂鱼干</span>
      </button>
    </div>
  </div>
}

export default function HomeActivity() {
  const location = useLocation()
  const { items, now, working, track } = useActivity()
  const [open, setOpen] = useState(false)
  const details = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    if (location.hash !== '#activity' || !details.current) return
    details.current.open = true
    details.current.querySelector('summary')?.focus({ preventScroll: true })
  }, [location.hash])
  const latest = items[0]
  if (!latest) return null
  const posts = items.filter(item => item.kind === 'article').length
  const projects = items.length - posts
  const overview = [posts && posts + ' 篇文章', projects && projects + ' 个项目'].filter(Boolean).join(' · ')
  return <div className={s.desk} id="activity" onKeyDown={event => {
    if (event.key !== 'Escape' || !details.current?.open) return
    details.current.open = false
    details.current.querySelector('summary')?.focus()
  }}>
    <CatControls open={open} working={working} listening={!!track} activity={latest.kind} />
    <details ref={details} onToggle={event => setOpen(event.currentTarget.open)}>
      <summary>
        {track ? <span className={s.music} aria-live="polite" aria-atomic="true" data-working={working || undefined}>
          <span className={s.meta}>
            <span className={s.levels} aria-hidden><i/><i/><i/><i/></span>
            {working ? <>正在用 Codex 工作<span className="sr-only">，正在听网易云音乐</span></> : '正在听网易云音乐'}
          </span>
          <bdi className={s.song} title={track.title}>{track.title}</bdi>
          <bdi className={s.artist} title={track.artist}>{track.artist}</bdi>
        </span> : <span data-working={working || undefined}>
          <span className={s.meta}><ActivityDot working={working} />{working ? deskTitle : open ? overview : <>
            {latest.label}{latest.at > 0 && <> · <When at={latest.at} now={now} /></>}
          </>}</span>
          <span className={s.headline} aria-live="polite">{working ? <CodexStatus /> : open ? deskTitle : latest.text}</span>
        </span>}
        <span className={s.more}><span>{open ? '收起动态' : '最近动态'}</span><ChevronDown size={17} aria-hidden /></span>
      </summary>
      <ul aria-label="最近动态">
        {items.map(item => {
          const Icon = activityIcons[item.kind]
          const content = <>
            <Icon size={17} aria-hidden />
            <span>{item.kind === 'article' && <span className={s.type}>{item.label} · </span>}{item.text}
              {item.kind !== 'article' && <ArrowUpRight size={14} aria-hidden />}</span>
            {item.at > 0 && <When at={item.at} now={now} />}
          </>
          return <li key={item.href}>{item.kind === 'article'
            ? <Link to={item.href} state={{ fromActivity: true }}>{content}</Link>
            : <a href={item.href} target="_blank" rel="noopener noreferrer">{content}</a>}</li>
        })}
      </ul>
      <Link className={s.timeline} to={timelinePath}>查看动态时间线 <ArrowRight size={16} aria-hidden /></Link>
    </details>
  </div>
}
