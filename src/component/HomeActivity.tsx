import { ArrowRight, ArrowUpRight, ChevronDown, Fish, PawPrint } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { timelinePath } from '../lib/pageRoutes'
import { useActivity } from '../lib/useActivity'
import { useCatInteraction } from '../lib/useCatInteraction'
import { useHydrated } from '../lib/useHydrated'
import DeskCat from './DeskCat'
import { ActivityDot, CodexStatus } from './ActivityStatus'
import { activityIcons } from './activityIcons'
import s from './HomeActivity.module.css'

const date = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', timeZone: 'Asia/Shanghai' })

function When({ at, now }: { at: number; now: number }) {
  const minutes = Math.floor((now - at) / 60_000)
  const iso = new Date(at).toISOString()
  const label = minutes < 0 || minutes >= 1440 ? date.format(at)
    : minutes < 1 ? '刚刚' : minutes < 60 ? minutes + ' 分钟前' : Math.floor(minutes / 60) + ' 小时前'
  return <time dateTime={iso}>{label}</time>
}

function CatControls({ open, working }: { open: boolean; working: boolean }) {
  const { target, hint, mood, active, playing, play, message } = useCatInteraction(open)
  const ready = useHydrated()
  const state = playing ? 'playing' : 'hint'
  return <div className={s.play} ref={target} role="group" aria-label="和阿橘玩">
    <div className={s.bubble} role="status" aria-atomic="true">{hint ? <span aria-hidden>{message}</span> : message}</div>
    <button className={s.portrait} type="button" disabled={!ready} aria-disabled={playing}
      aria-label="摸摸阿橘的头" onClick={() => play('pet')}>
      <DeskCat open={open} working={working} mood={mood} hint={hint} />
    </button>
    <div className={s.actions}>
      <button type="button" disabled={!ready} aria-disabled={playing} data-state={active === 'pet' ? state : undefined}
        aria-label="摸一摸阿橘" onClick={() => play('pet')}>
        <span><PawPrint size={16} aria-hidden />摸一摸</span>
      </button>
      <button type="button" disabled={!ready} aria-disabled={playing} data-state={active === 'feed' ? state : undefined}
        aria-label="给阿橘一条小鱼干" onClick={() => play('feed')}>
        <span><Fish size={17} aria-hidden />喂鱼干</span>
      </button>
    </div>
  </div>
}

export default function HomeActivity() {
  const location = useLocation()
  const { items, now, working } = useActivity()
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
    <CatControls open={open} working={working} />
    <details ref={details} onToggle={event => setOpen(event.currentTarget.open)}>
      <summary>
        <span data-working={working || undefined}>
          <span className={s.meta}><ActivityDot working={working} />{working ? '阿橘的工作台' : open ? overview : <>
            {latest.label}{latest.at > 0 && <> · <When at={latest.at} now={now} /></>}
          </>}</span>
          <span className={s.headline} aria-live="polite">{working ? <CodexStatus /> : open ? '阿橘的工作台' : latest.text}</span>
        </span>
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
