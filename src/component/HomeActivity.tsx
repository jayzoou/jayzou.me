import { ArrowRight, ArrowUpRight, ChevronDown, Fish, PawPrint } from 'lucide-react'
import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import type { CatAction } from '../../shared/deskCat'
import type { DailyMood, RestPose } from '../../shared/activity'
import { getArticle } from '../content/catalog'
import { deskTitle } from '../content/desk'
import { projectPath, site } from '../content/projects'
import { timelinePath } from '../lib/pageRoutes'
import { useActivity } from '../lib/useActivity'
import { petSide, setFishOrigin, type PetSide } from '../lib/catMotion'
import { deskEnvironment, rainy } from '../lib/deskEnvironment'
import { yardScene } from '../lib/deskYard'
import { useYardPlay } from '../lib/useDeskMotion'
import { BallKey } from './CatYardPlay'
import { useDeskWeather } from '../lib/useDeskWeather'
import { useWorkStretch } from '../lib/useWorkStretch'
import { ExploreActive, sharePrefix } from '../lib/explore/entry'
import { skyNames, type DeskWeather } from '../../shared/deskWeather'
import { useCatInteraction } from '../lib/useCatInteraction'
import { useHydrated } from '../lib/useHydrated'
import DeskCat, { type DeskActivity, type HomeTask } from './DeskCat'
import InsideLink from './InsideLink'
import { ActivityDot } from './ActivityStatus'
import DeskStatus from './DeskStatus'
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

// A wake starts from a visible nap. Once a seated pose has replaced it,
// a later work signal must not put the cat back on the mat.
function useWake(pose: RestPose | undefined, coding: boolean) {
  const [phase, setPhase] = useState<'ready' | 'waking'>()
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: no-preference)')
    const clear = () => setPhase(undefined)
    if (pose === 'nap') {
      const update = () => setPhase(motion.matches ? 'ready' : undefined)
      update()
      motion.addEventListener('change', update)
      return () => motion.removeEventListener('change', update)
    }
    if (!phase) return
    // Once play or another task has taken over, don't rewind to the nap.
    if (!motion.matches || pose || !coding) {
      clear()
      return
    }
    if (phase === 'ready') {
      setPhase('waking')
      return
    }
    const timer = window.setTimeout(clear, 2200)
    motion.addEventListener('change', clear)
    return () => {
      window.clearTimeout(timer)
      motion.removeEventListener('change', clear)
    }
  }, [pose, coding, phase])
  return !!phase && coding && !pose
}

function CatControls({ open, now, working, task, listening, glancing, activity, pose, weather, stretch, connected, dailyMood }: {
  open: boolean; now: number; working: boolean; task?: HomeTask; listening: boolean; glancing: boolean; activity: DeskActivity; pose?: RestPose
  weather?: DeskWeather
  stretch: boolean
  connected: boolean
  dailyMood?: DailyMood
}) {
  const cat = useRef<SVGSVGElement>(null)
  const [side, setSide] = useState<PetSide>('middle')
  const [attention, setAttention] = useState<CatAction>()
  const [playedBall, setPlayedBall] = useState(false)
  const light = useMemo(() => deskEnvironment(now, working, weather?.daylight), [now, working, weather?.daylight])
  const waking = useWake(pose, working && !task)
  const area = !working && !listening && !pose && !waking && !stretch ? yardScene(light, weather?.sky) : undefined
  const [settled, setSettled] = useState(false)
  // Wait for a healthy stream or snapshot. Never take a disconnect for the
  // end of work, or move an already idle cat indoors just for a reconnect.
  const eligible = !!area
  useEffect(() => {
    if (!eligible) setSettled(false)
    else if (connected) {
      const timer = window.setTimeout(() => setSettled(true), 750)
      return () => window.clearTimeout(timer)
    }
  }, [eligible, connected])
  const yard = settled ? area : undefined
  const distracted = !!attention || glancing || !!pose || waking
  const workMood = !working ? undefined : light.yawn ? 'night'
    : !weather?.stale && rainy(weather?.sky) ? 'rain'
    : light.calendar.casual ? 'weekend'
    : listening && !task ? 'codingMusic' : undefined
  const quiet = !connected || open || playedBall || distracted || stretch || (!dailyMood && !workMood && (working || listening))
  const { target, paused, hint, mood, active, playing, play, message } = useCatInteraction(quiet, !!yard, dailyMood, workMood)
  const games = useYardPlay(yard, paused || playing, !open && !distracted && !hint)
  function kick() {
    setPlayedBall(true)
    games.play('chase', cat.current)
  }
  const stretching = useWorkStretch(working && stretch, paused || !working || distracted || !!mood || !!hint)
  const ready = useHydrated()
  const state = playing ? 'playing' : 'hint'

  function look(action: CatAction, pointer: string) {
    if (pointer === 'mouse' && window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
      setAttention(action)
    }
  }

  function pet(direction: PetSide) {
    if (playing) return
    setSide(direction)
    play('pet')
  }

  function feed(button: HTMLButtonElement) {
    if (playing) return
    setFishOrigin(cat.current, button)
    play('feed')
  }

  return <div className={s.play} ref={target} data-paused={paused || undefined} role="group" aria-label="和阿橘玩">
    <div className={s.bubble} role="status" aria-atomic="true">{hint ? <span aria-hidden>{message}</span> : message}</div>
    <button className={s.portrait} type="button" disabled={!ready} aria-disabled={playing}
      aria-label="摸摸阿橘的头" onClick={event => {
        if (yard && event.target instanceof Element && event.target.hasAttribute('data-yard-hit')) kick()
        else pet(petSide(cat.current, event))
      }}>
      <DeskCat ref={cat} paused={paused} side={side} attention={mood ? undefined : attention} open={open} working={working} listening={listening} stretching={stretching}
        room={{ light, sky: weather?.sky }} yard={yard && (games.turn ?? {})}
        rest={waking ? 'wake' : pose} task={task} activity={activity} mood={mood} hint={hint} glance={glancing && !mood} />
    </button>
    {yard && <BallKey kick={kick} />}
    <div className={s.actions}>
      <button type="button" disabled={!ready} aria-disabled={playing} data-state={active === 'pet' ? state : undefined}
        onPointerEnter={event => look('pet', event.pointerType)} onPointerLeave={() => setAttention(undefined)}
        aria-label="摸一摸阿橘" onClick={() => pet('middle')}>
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
  const { items, now, working, task, track, pose, stretch, connected, dailyMood } = useActivity()
  const [open, setOpen] = useState(false)
  const details = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    if (location.hash !== '#activity' || !details.current) return
    details.current.open = true
    details.current.querySelector('summary')?.focus({ preventScroll: true })
  }, [location.hash])
  const latest = items[0]
  if (!latest) return null
  const showOverview = latest.kind === 'article' && !!getArticle(latest.href)?.featured
  const label = showOverview ? (latest.at ? '更新' : deskTitle) : latest.label
  const posts = items.filter(item => item.kind === 'article').length
  const projects = items.length - posts
  const overview = [posts && posts + ' 篇文章', projects && projects + ' 个项目'].filter(Boolean).join(' · ')
  return <div className={s.desk} id="activity" onKeyDown={event => {
    if (event.key !== 'Escape' || !details.current?.open) return
    details.current.open = false
    details.current.querySelector('summary')?.focus()
  }}>
    <CatControls open={open} now={now} working={working} task={task} listening={!!track} glancing={glancing}
      activity={latest.kind} pose={pose} weather={weather} stretch={stretch} connected={connected} dailyMood={dailyMood} />
    <details ref={details} onToggle={event => setOpen(event.currentTarget.open)}>
      <summary>
        {working || track ? <DeskStatus working={working} task={task} track={track} /> : <span>
          <span className={s.meta}><ActivityDot working={false} />{open ? overview : <>
            {label}
            {latest.at > 0 && <> · <When at={latest.at} now={now} /></>}
          </>}</span>
          <span className={s.headline} aria-live="polite">{open ? deskTitle : showOverview ? '近期 ' + overview : latest.text}</span>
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
      <InsideLink to={projectPath(site.id)}
        onPointerEnter={() => setHover(true)} onPointerLeave={() => setHover(false)}
        onFocus={event => setFocus(event.currentTarget.matches(':focus-visible'))} onBlur={() => setFocus(false)}>
        阿橘这次为什么没用大模型？
      </InsideLink>
      {weather && <a className={s.credit} href="https://open-meteo.com/" target="_blank" rel="noreferrer"
        title={'窗景根据 Open-Meteo 天气数据绘制 · ' + new Date(weather.at).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}>
        深圳 · {skyNames[weather.sky]} {Math.round(weather.celsius)}°{weather.stale && '（缓存）'} · Open-Meteo
      </a>}
    </div>
  </>
}
