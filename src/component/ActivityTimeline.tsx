import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { timelineEntryId, timelinePath } from '../lib/pageRoutes'
import { useActivity } from '../lib/useActivity'
import { useHydrated } from '../lib/useHydrated'
import { activityIcons } from './activityIcons'
import DeskCat from './DeskCat'
import { ActivityDot, CodexStatus } from './ActivityStatus'
import s from './ActivityTimeline.module.css'

const month = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long', timeZone: 'Asia/Shanghai' })
const day = new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric', timeZone: 'Asia/Shanghai' })
const clock = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Shanghai' })
const sources = { all: '全部', articles: '文章', github: 'GitHub' }

export default function ActivityTimeline() {
  const { timeline, working, status } = useActivity()
  const { search, hash } = useLocation()
  const filter = useHydrated() ? new URLSearchParams(search).get('source') : null
  const selected = filter === 'articles' || filter === 'github' ? filter : 'all'
  const groups = new Map<string, typeof timeline>()
  for (const item of timeline) {
    if (selected !== 'all' && (selected === 'articles') !== (item.kind === 'article')) continue
    const title = item.at ? month.format(item.at) : '精选文章'
    const entries = groups.get(title) ?? []
    entries.push(item)
    groups.set(title, entries)
  }
  useEffect(() => {
    if (!hash.startsWith('#entry-')) return
    document.getElementById(hash.slice(1))?.focus({ preventScroll: true })
  }, [hash])

  return <div className={s.page}>
    <Link to="/#activity" className={s.back}><ArrowLeft size={15} aria-hidden /> 返回工作台</Link>
    <header className={s.header}>
      <div>
        <h1>动态时间线</h1>
        <p aria-live="polite" data-working={working || undefined}>
          {working ? <><ActivityDot working /><CodexStatus /></> : '我最近写的文章和代码'}
        </p>
      </div>
      <DeskCat working={working} activity={groups.values().next().value?.[0]?.kind} />
    </header>
    <nav className={s.filters} aria-label="动态来源">
      {Object.entries(sources).map(([key, label]) =>
        <Link key={key} to={timelinePath + (key === 'all' ? '' : '?source=' + key)}
          aria-current={selected === key ? 'page' : undefined} preventScrollReset>{label}</Link>)}
    </nav>
    {[...groups].map(([title, entries]) => <section key={title} className={s.month}>
      <h2>{title}</h2>
      <ol>
        {entries.map(item => {
          const isPost = item.kind === 'article'
          const Icon = activityIcons[item.kind]
          const content = <>
            {item.at > 0 && <time dateTime={new Date(item.at).toISOString()}>{day.format(item.at)}<span>{clock.format(item.at)}</span></time>}
            <span className={s.icon}><Icon size={16} aria-hidden /></span>
            <span className={s.copy}><span>{item.label}</span>{item.text}</span>
            {isPost ? <ArrowRight size={17} aria-hidden /> : <ArrowUpRight size={17} aria-hidden />}
          </>
          return <li key={item.href}>
            {isPost ? <Link to={item.href} id={timelineEntryId(item.href)} state={{ fromTimeline: selected }}>{content}</Link>
              : <a href={item.href} target="_blank" rel="noopener noreferrer">{content}</a>}
          </li>
        })}
      </ol>
    </section>)}
    {selected !== 'articles' && (status === 'unavailable' || !groups.size) && <p className={s.empty} role="status">
      {status === 'loading' ? '正在读取 GitHub 动态…' : status === 'unavailable'
        ? '暂时无法读取 GitHub 动态，稍后会自动重试。' : '近 30 天暂无可展示的公开项目动态。'}
    </p>}
  </div>
}
