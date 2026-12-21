import { ArrowRight, ArrowUpRight, ChevronDown, Fish, PawPrint } from 'lucide-react'
import { useContext, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import type { CatAction } from '../../shared/deskCat'
import type { RestPose } from '../../shared/activity'
import { timelinePath } from '../lib/pageRoutes'
import { useActivity } from '../lib/useActivity'
import { deskEnvironment } from '../lib/deskEnvironment'
import { useDeskWeather } from '../lib/useDeskWeather'
import { useWorkStretch } from '../lib/useWorkStretch'
import { ExploreActive, sharePrefix } from '../lib/explore/entry'
import { skyNames, type DeskWeather } from '../../shared/deskWeather'
import { useCatInteraction } from '../lib/useCatInteraction'
import { useHydrated } from '../lib/useHydrated'
import DeskCat, { type DeskActivity, type HomeTask } from './DeskCat'
import InsideLink from './InsideLink'
import { ActivityDot, CodexStatus } from './ActivityStatus'
import { activityIcons } from './activityIcons'
import s from './HomeActivity.module.css'

const deskTitle = '阿橘 & jay 的日常'
const taskTitles = { writing: '正在写博客', testing: '正在测试', deploying: '正在部署' }
const date = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', timeZone: 'Asia/Shanghai' })

function When({ at, now }: { at: number; now: number }) {
  const minutes = Math.floor((now - at) / 60_000)
  const iso = new Date(at).toISOString()
  const label = minutes < 0 || minutes >= 1440 ? date.format(at)
    : minutes < 1 ? '刚刚' : minutes < 60 ? minutes + ' 分钟前' : Math.floor(minutes / 60) + ' 小时前'
  return <time dateTime={iso}>{label}</time>
}

// Input can clear the nap shortly before a Codex turn starts. Only a live
// work signal can start the rubbing animation, never an expired pose.
function useWake(pose: RestPose | undefined, coding: boolean) {
  const [drowsy, setDrowsy] = useState(false)
  useEffect(() => {
    if (pose === 'nap') {
      const motion = window.matchMedia('(prefers-reduced-motion: no-preference)')
      const update = () => setDrowsy(motion.matches)
      update()
      motion.addEventListener('change', update)
      return () => motion.removeEventListener('change', update)
    } else if (drowsy) {
      const timer = window.setTimeout(() => setDrowsy(false), coding ? 2200 : 15_000)
      return () => window.clearTimeout(timer)
    }
  }, [pose, coding, drowsy])
  return drowsy && coding
}

function CatControls({ open, now, working, task, listening, glancing, activity, pose, weather, stretch }: {
  open: boolean; now: number; working: boolean; task?: HomeTask; listening: boolean; glancing: boolean; activity: DeskActivity; pose?: RestPose
  weather?: DeskWeather
  stretch: boolean
}) {
  const cat = useRef<SVGSVGElement>(null)
  const [attention, setAttention] = useState<CatAction>()
  const waking = useWake(pose, working && !task)
  const distracted = !!attention || glancing || !!pose || waking
  const { target, hint, mood, active, playing, play, message } = useCatInteraction(open || distracted || stretch)
  const stretching = useWorkStretch(working && stretch, !working || distracted || !!mood || !!hint)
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
      <DeskCat ref={cat} attention={mood ? undefined : attention} open={open} working={working} listening={listening} stretching={stretching}
        room={{ light: deskEnvironment(now, working, weather?.daylight), sky: weather?.sky }}
        rest={waking ? 'wake' : pose} task={task} activity={activity} mood={mood} hint={hint} glance={glancing && !mood} />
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

function Activity({ glancing, weather }: { glancing: boolean; weather?: DeskWeather }) {
  const location = useLocation()
  const { items, now, working: coding, task, track, pose, stretch } = useActivity()
  const working = coding || !!task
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
    <CatControls open={open} now={now} working={working} task={task} listening={!!track} glancing={glancing}
      activity={latest.kind} pose={pose} weather={weather} stretch={stretch} />
    <details ref={details} onToggle={event => setOpen(event.currentTarget.open)}>
      <summary>
        {track ? <span className={s.music} aria-live="polite" aria-atomic="true" data-working={working || undefined}>
          <span className={s.meta}>
            <span className={s.levels} aria-hidden><i/><i/><i/><i/></span>
            {working ? <>{task ? taskTitles[task] : '正在用 Codex 工作'}<span className="sr-only">，正在听网易云音乐</span></> : '正在听网易云音乐'}
          </span>
          <bdi className={s.song} title={track.title}>{track.title}</bdi>
          <bdi className={s.artist} title={track.artist}>{track.artist}</bdi>
        </span> : <span data-working={working || undefined}>
          <span className={s.meta}><ActivityDot working={working} />{working ? deskTitle : open ? overview : <>
            {latest.label}{latest.at > 0 && <> · <When at={latest.at} now={now} /></>}
          </>}</span>
          <span className={s.headline} aria-live="polite">{task ? taskTitles[task] : coding ? <CodexStatus /> : open ? deskTitle : latest.text}</span>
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

export default function HomeActivity() {
  const [hover, setHover] = useState(false)
  const [focus, setFocus] = useState(false)
  const { hash } = useLocation()
  const exploring = useContext(ExploreActive)
  const weather = useDeskWeather(!exploring && !hash.startsWith(sharePrefix))
  return <>
    <Activity glancing={hover || focus} weather={weather ?? undefined} />
    <div className={s.links}>
      <InsideLink to="/inside/"
        onPointerEnter={() => setHover(true)} onPointerLeave={() => setHover(false)}
        onFocus={event => setFocus(event.currentTarget.matches(':focus-visible'))} onBlur={() => setFocus(false)}>
        这个博客是怎么做的？
      </InsideLink>
      {weather && <a className={s.credit} href="https://open-meteo.com/" target="_blank" rel="noreferrer"
        title={'窗景根据 Open-Meteo 天气数据绘制 · ' + new Date(weather.at).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}>
        深圳 · {skyNames[weather.sky]} {Math.round(weather.celsius)}°{weather.stale && '（缓存）'} · Open-Meteo
      </a>}
    </div>
  </>
}
