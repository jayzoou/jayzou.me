import { ArrowRight, ArrowUpRight, ChevronDown } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { timelinePath } from '../lib/pageRoutes'
import { useActivity } from '../lib/useActivity'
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
  return <details className={s.desk} ref={details} id="activity"
    onToggle={event => setOpen(event.currentTarget.open)}
    onKeyDown={event => {
      if (event.key !== 'Escape' || !event.currentTarget.open) return
      event.currentTarget.open = false
      event.currentTarget.querySelector('summary')?.focus()
    }}>
    <summary>
      <DeskCat open={open} working={working} />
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
}
