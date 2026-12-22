import { useEffect, useRef, useState } from 'react'
import { Cat, Fish, Headphones, PawPrint, Pause, Play, RotateCcw } from 'lucide-react'
import { catMoods, moodHint, type CatMood } from '../content/catMood'
import type { CatAction } from '../../shared/deskCat'
import { festivalNames, specialNames } from '../lib/deskCalendar'
import { deskClock as clock, deskEnvironment, periods } from '../lib/deskEnvironment'
import { skyNames, type DeskWeather, type Sky } from '../../shared/deskWeather'
import { useDeskWeather } from '../lib/useDeskWeather'
import { useCatReply } from '../lib/useCatInteraction'
import { microLabels, usePreviewMood, yardLabels } from '../lib/usePreviewMood'
import { canPlay, yardScene } from '../lib/deskYard'
import { BallKey } from './CatYardPlay'
import { useDeskVisibility, useYardPlay } from '../lib/useDeskMotion'
import { petSide, setFishOrigin, type PetSide } from '../lib/catMotion'
import { useWorkStretch } from '../lib/useWorkStretch'
import MotionReview, { type Clip } from './MotionReview'
import DeskCat from './DeskCat'
import NaturePreview from './NaturePreview'
import desk from './HomeActivity.module.css'
import s from './DeskPreview.module.css'

const scenes = {
  yard: '空闲 · 跟随日历',
  reading: '看书页', coding: '键盘踩奶', writing: '写博客', testing: '测试', deploying: '部署',
  gardening: '看蝴蝶', sending: '纸飞机', listening: '听歌', stretch: '伸懒腰', yarn: '玩毛线球', nap: '趴睡',
}
const examples = [
  { label: '周末小院', scene: 'yard', day: '2026-06-27', minute: 930, sky: 'clear', music: false },
  { label: '国庆小院', scene: 'yard', day: '2026-10-05', minute: 930, sky: 'clear', music: false },
  { label: '黄昏小院', scene: 'yard', day: '2026-06-27', minute: 1070, sky: 'clear', music: false },
  { label: '夏夜萤火虫', scene: 'yard', day: '2026-06-27', minute: 1260, sky: 'clear', music: false },
  { label: '雨天门廊', scene: 'yard', day: '2026-06-27', minute: 840, sky: 'drizzle', music: false },
  { label: '雨天拨球', scene: 'yarn', day: '2026-03-24', minute: 930, sky: 'rain', music: false },
  { label: '午后听歌', scene: 'listening', day: '2026-06-24', minute: 930, sky: 'clear', music: true },
  { label: '圣诞小睡', scene: 'nap', day: '2026-12-25', minute: 1230, sky: 'snow', music: false },
  { label: '生日夜班', scene: 'testing', day: '2026-02-17', minute: 90, sky: 'snow', music: true },
] as const
const shortcuts = ['live', 'clear', 'overcast', 'rain', 'snow'] as const
// Shortcuts select real dates. All props come from the same calendar as the homepage.
const occasions = [
  ['周末', '2026-12-20'], ['调休补班', '2027-01-31'], ['元旦', '2027-01-01'],
  ['春节', '2027-02-06'], ['清明节', '2027-04-05'], ['劳动节', '2027-05-01'],
  ['端午节', '2027-06-09'], ['中秋节', '2027-09-15'], ['国庆节', '2027-10-01'],
  ['圣诞节', '2026-12-25'], ['阿橘生日', '2027-02-17'], ['博客周年', '2027-03-30'],
] as const
const overlaps = [['春节遇上生日', '2026-02-17'], ['国庆遇上中秋', '2025-10-06']] as const
type Scene = keyof typeof scenes
type Selection = Sky | 'live'
const presets = [90, 330, 510, 720, 930, 1090, 1230, 1380]
const scales = { large: '放大', desktop: '桌面', phone: '手机' }
const feelings = [
  ['work2', '工作 2 小时'], ['work5', '工作 5 小时'], ['music5', '听歌 5 首'], ['music15', '听歌 15 首'],
  ['night', '凌晨工作'], ['rain', '雨天工作'], ['weekend', '周末工作'], ['codingMusic', '听歌写代码'],
] as const
const pad = (value: number) => String(value).padStart(2, '0')
const hhmm = (value: number) => pad(Math.floor(value / 60)) + ':' + pad(value % 60)

export default function DeskPreview({ snapshot, initialDay = '', initialScene = 'coding' }: {
  snapshot?: DeskWeather; initialDay?: string; initialScene?: Scene
}) {
  const cat = useRef<SVGSVGElement>(null)
  const [mood, setMood] = usePreviewMood()
  const [speech, setSpeech] = useState<{ feeling?: CatMood; text: string }>()
  const nextLine = useRef<Partial<Record<CatMood, number>>>({})
  const { remember, answer } = useCatReply()
  const [side, setSide] = useState<PetSide>('middle')
  const [day, setDay] = useState(initialDay)
  const [minute, setMinute] = useState(930)
  const [scene, setScene] = useState<Scene>(initialScene)
  const [selection, setSelection] = useState<Selection>(initialDay ? 'clear' : 'live')
  const live = selection === 'live'
  const current = useDeskWeather(live && !snapshot)
  const sample = snapshot ?? current
  const sky = live ? sample?.sky : selection
  const options = { live: snapshot ? '晴天示例' : '深圳实况', ...skyNames, clear: '晴天', overcast: '阴天' }
  const [music, setMusic] = useState(false)
  const [scale, setScale] = useState<keyof typeof scales>('large')
  const [playing, setPlaying] = useState<false | 'day' | 'month'>(false)
  const [replay, setReplay] = useState(0)
  const [waking, setWaking] = useState(false)
  const [cue, setCue] = useState(0)
  const [pace, setPace] = useState('标准')
  const [review, setReview] = useState<Clip>()
  const { target, visibility } = useDeskVisibility()
  const paused = visibility === 'hidden'
  const [reduced, setReduced] = useState(false)
  const task = scene === 'writing' || scene === 'testing' || scene === 'deploying' ? scene : undefined
  const activity = scene === 'gardening' ? 'created' : scene === 'sending' ? 'push' : 'article'
  const working = !!task || scene === 'coding'
  const rest = scene === 'yarn' || scene === 'nap' || scene === 'stretch' ? scene : undefined
  const listening = scene === 'listening' || (working && music)
  const stretching = useWorkStretch(cue, !cue || !working || waking || !!mood)
  const light = deskEnvironment(day ? Date.parse(day + 'T' + hhmm(minute) + ':00+08:00') : 0, working, live ? sample?.daylight : undefined)
  const { kind, special, festivals, years, scheduled } = light.calendar
  const labels = festivals.map(name => festivalNames[name])
  if (special) labels.push(special === 'blog' ? '博客 ' + years + ' 周年' : specialNames[special])
  const occasion = labels.join(' · ') || (kind === 'makeup' ? '调休补班' : kind === 'weekend' ? '周末' : '平日')
  const period = periods.find(p => p.id === light.period)

  const yard = scene === 'yard' ? yardScene(light, sky) : undefined
  const games = useYardPlay(yard, paused || !!mood || !!review)
  const kick = () => games.play('chase', cat.current)
  const game = games.turn?.action
  const yardName = kind === 'holiday' ? '假日小院' : '周末小院'
  const yardTitle = game ? yardLabels[game] : yard === 'porch' ? '门廊' : yardName
  const roomTitle = stretching ? '伏低前伸' : waking ? '睡醒抬头' : scene === 'yard' ? '室内看书' : scenes[scene]

  function today(now: number) {
    const [date, time] = clock.format(now).split(' ')
    const [hour, mins] = time.split(':').map(Number)
    setDay(date)
    setMinute(hour * 60 + mins)
    setPlaying(false)
  }

  useEffect(() => {
    const previous = document.title
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => {
      setReduced(motion.matches)
      if (motion.matches) setReview(undefined)
    }
    update()
    motion.addEventListener('change', update)
    document.title = '阿橘 · 动作与环境预览'
    return () => {
      motion.removeEventListener('change', update)
      document.title = previous
    }
  }, [])
  useEffect(() => {
    if (!live) return
    today(snapshot?.at ?? Date.now())
    if (snapshot) return
    const timer = window.setInterval(() => today(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [live, snapshot])
  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => {
      if (document.hidden) return
      if (playing === 'day') setMinute(value => (value + 5) % 1440)
      else setDay(date => {
        const next = new Date(Date.parse(date) + 86_400_000).toISOString().slice(0, 10)
        return next.startsWith(date.slice(0, 7)) ? next : date.slice(0, 8) + '01'
      })
    }, playing === 'month' ? 850 : 200)
    return () => window.clearInterval(timer)
  }, [playing])
  useEffect(() => {
    if (!waking) return
    const timer = window.setTimeout(() => setWaking(false), 2200)
    return () => window.clearTimeout(timer)
  }, [waking])
  useEffect(() => {
    if (!speech) return
    const timer = window.setTimeout(() => setSpeech(undefined), speech.feeling ? 4000 : 2600)
    return () => window.clearTimeout(timer)
  }, [speech])

  function simulate() {
    if (live) setSelection(sky ?? 'clear')
    setPlaying(false)
  }

  function pickDate(date: string, showMoon = false) {
    simulate()
    setDay(date)
    if (showMoon) {
      setSelection('clear')
      setMinute(21 * 60)
    }
  }

  function choose(next: Scene) {
    setReview(undefined)
    setSpeech(undefined)
    remember()
    setMood(undefined)
    setCue(0)
    setWaking(scene === 'nap' && next === 'coding' && window.matchMedia('(prefers-reduced-motion: no-preference)').matches)
    if (next === scene && next === 'stretch') setReplay(value => value + 1)
    setScene(next)
  }

  function previewFeeling(feeling: CatMood) {
    simulate()
    choose(feeling.startsWith('music') ? 'listening' : 'coding')
    setWaking(false)
    if (feeling === 'rain' || feeling === 'weekend' || feeling === 'codingMusic') {
      setDay(feeling === 'weekend' ? '2026-06-27' : '2026-06-24')
      setSelection(feeling === 'rain' ? 'rain' : 'clear')
    }
    setReplay(value => value + 1)
    setMusic(feeling === 'codingMusic')
    setMinute(feeling === 'night' ? 90 : 930)
    // Step through every line without changing the visitor's homepage rotation.
    const lines = catMoods[feeling].lines
    const index = nextLine.current[feeling] ?? 0
    const line = lines[index]
    nextLine.current[feeling] = (index + 1) % lines.length
    remember(line)
    setSpeech({ feeling, text: line.text })
  }

  function respond(action: CatAction) {
    const text = answer(action)
    setSpeech(text ? { text } : undefined)
    setMood(action)
  }

  function pet(direction: PetSide) {
    if (mood) return
    setSide(direction)
    respond('pet')
  }

  function inspect(clip?: Clip) {
    simulate()
    choose(scene)
    const action = waking ? 'wake' : stretching ? 'work' : rest === 'nap' ? 'scene' : rest
    setReview(clip ?? mood ?? game ?? (yard ? 'ball' : action) ?? 'scene')
  }

  function previewStretch() {
    setMood(undefined)
    if (stretching) {
      setCue(0)
      return
    }
    if (!working) {
      setMusic(listening)
      setScene('coding')
    }
    setWaking(false)
    setCue(value => value + 1)
  }

  return <main className={s.panel}>
    <header><Cat aria-hidden /><h1>{yard ? '阿橘的' + yardName : '阿橘的小房间'}</h1>
      {import.meta.env.DEV ? <a href="/?desk=compare">版本对比</a> : <span>本地预览</span>}
      <button onClick={() => { today(snapshot?.at ?? Date.now()); setSelection('live'); choose('reading'); setScale('large'); setMusic(false); setPace('标准') }}>
        <RotateCcw size={15} aria-hidden />{snapshot ? '重置预览' : '回到此刻'}
      </button>
    </header>
    <div className={s.stage} ref={target}>
      <div className={s.bar}>
        <div><b>{hhmm(minute)}</b> {period?.label} · {occasion}</div>
        <div className={s.switch} role="group" aria-label="预览尺寸">
          {Object.entries(scales).map(([id, label]) => <button key={id} aria-pressed={scale === id}
            onClick={() => setScale(id as keyof typeof scales)}>{label}</button>)}
        </div>
      </div>
      {review ? <MotionReview initial={review} paused={paused} size={scale} pace={pace} exit={() => setReview(undefined)}
        portrait={{ working, task, activity, listening, rest, side, room: { light, sky }, yard: yard && {} }} /> : <>
        <div className={s.frame} data-size={scale} data-pace={pace}>
          <div className={`${desk.bubble} ${s.speech}`} role="status">{speech?.text}</div>
          <button className={s.touch} aria-label="摸摸阿橘的头" aria-disabled={!!mood}
            onClick={event => {
              if (yard && event.target instanceof Element && event.target.hasAttribute('data-yard-hit')) kick()
              else pet(petSide(cat.current, event))
            }}>
            <DeskCat key={replay} ref={cat} paused={paused} side={side} mood={mood} working={working} listening={listening} stretching={stretching}
              hint={speech?.feeling && moodHint(speech.feeling)}
              task={task} activity={activity} rest={waking ? 'wake' : rest} room={{ light, sky }} yard={yard && (games.turn ?? {})} />
          </button>
          {yard && <BallKey kick={kick} />}
        </div>
        <div className={s.caption}>{day} · 北京时间 · {yard ? yardTitle : roomTitle}{working && listening && ' · 听歌'}{light.lamp && ' · 暖灯'}
          {!reduced && <button className={s.slow} onClick={() => inspect()}>慢放检查</button>}
        </div>
        <div className={s.games} role="group" aria-label="今日心情">
          {feelings.map(([id, label]) => <button key={id} aria-pressed={speech?.feeling === id}
            onClick={() => previewFeeling(id)}>{label}</button>)}
        </div>
        <div className={s.guide}>再点同一个心情看下一句。12 秒内摸头或喂鱼，听阿橘接着说。</div>
        {yard && <>
          <div className={s.guide}>点红色小球，阿橘会扑过去把球勾回来。</div>
          {!reduced && <div className={s.examples} role="group" aria-label="小院玩耍">
            {(['ball', 'leaf', 'catch', 'roll'] as const).map(id => <button key={id} aria-pressed={game === id}
              disabled={!!mood || !canPlay(yard, id)}
              onClick={() => games.play(id)}>{yardLabels[id]}</button>)}
          </div>}
        </>}
        <NaturePreview day={day} light={light} pick={pickDate} playing={playing === 'month'} toggle={() => {
          if (playing === 'month') setPlaying(false)
          else {
            pickDate(day.slice(0, 8) + '01', true)
            setPlaying('month')
          }
        }} />
        <div className={s.guide}>轻点额头、耳朵或脸颊，阿橘会迎着手蹭。戴耳机或帽子时，试试挠脸颊。</div>
        {!reduced && <div className={`${s.examples} ${s.replays}`} role="group" aria-label="微动作回放">
          {(['yawn', 'butterfly', 'blink', 'wash', 'loaf', 'knead'] as const).map(id =>
            <button key={id} onClick={() => inspect(id)}>{microLabels[id]}</button>)}
        </div>}
        <div className={s.examples} role="group" aria-label="互动示例">
          {examples.map(sample => <button key={sample.label} onClick={() => {
            choose(sample.scene)
            setPlaying(false)
            setDay(sample.day)
            setMinute(sample.minute)
            setSelection(sample.sky)
            setMusic(sample.music)
          }}>{sample.label}</button>)}
        </div>
        <div className={s.motion} role="group" aria-label="和阿橘玩">
          <button disabled={!!mood} onClick={() => pet('middle')}><PawPrint size={15} />摸摸头</button>
          <button disabled={!!mood} onClick={event => {
            setFishOrigin(cat.current, event.currentTarget)
            respond('feed')
          }}><Fish size={16} />喂鱼干</button>
          <button disabled={reduced || waking} onClick={() => {
            choose('coding')
            setWaking(true)
          }}>睡醒抬头</button>
          {(['stretch', 'yarn', 'nap'] as const).map(id => <button key={id} aria-pressed={scene === id}
            onClick={() => choose(id)}>{scenes[id]}</button>)}
        </div>
        <div className={s.motion} role="group" aria-label="工作与听歌">
          <button aria-pressed={scene === 'listening'} onClick={() => choose('listening')}>听歌律动</button>
          <button aria-pressed={working && listening} onClick={() => {
            if (!working) choose('coding')
            setMusic(true)
          }}>边听边工作</button>
          <button aria-pressed={stretching} disabled={reduced} onClick={previewStretch}>{stretching ? '结束伸展' : '久坐伸展'}</button>
        </div>
        {reduced ? <p>系统已开启减少动态效果，保留静态姿势。</p> :
          <div className={s.tempo}>模拟节拍
            <div className={s.switch} role="group" aria-label="模拟节拍">
              {['舒缓', '标准', '轻快'].map(speed => <button key={speed} aria-pressed={pace === speed} onClick={() => {
                setPace(speed)
                if (working) setMusic(true)
                else if (!listening) choose('listening')
              }}>{speed}</button>)}
            </div>
          </div>}
      </>}
    </div>
    <div className={s.dates} role="group" aria-label="节日与日程">
      {occasions.map(([label, date]) => <button key={date} title={date} aria-pressed={day === date}
        onClick={() => pickDate(date)}>{label}</button>)}
    </div>
    <div className={s.overlaps} role="group" aria-label="特殊日期">
      {overlaps.map(([label, date]) => <button key={date} title={date} aria-pressed={day === date}
        onClick={() => pickDate(date)}>{label}</button>)}
    </div>
    {day && !scheduled && <p>此年份未收录调休表，仅按已知节日和自然周末预览。</p>}
    <div className={s.weather} role="group" aria-label="天气切换">
      {shortcuts.map(key => <button key={key} aria-pressed={key === selection}
        onClick={() => setSelection(key)}>{options[key]}</button>)}
    </div>
    <div className={s.source} aria-live="polite">
      {live && snapshot ? '本地模拟 · ' + options[snapshot.sky] : live ? sample ? <>
        深圳 · {skyNames[sample.sky]} {Math.round(sample.celsius)}° · {clock.format(sample.at)}
        {sample.stale && '（缓存）'} · <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>
      </> : sample === null ? '天气暂不可用，显示常规窗景' : '正在获取深圳天气…'
        : '模拟天气 · ' + options[selection] + (sky === 'clear' && light.night ? ' · 白天可见阳光' : '')}
    </div>
    <div className={s.time}>
      <button aria-label={playing === 'day' ? '暂停播放' : '播放一天'} onClick={() => { simulate(); setPlaying(playing === 'day' ? false : 'day') }}>
        {playing === 'day' ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}{playing === 'day' ? '暂停' : '播放一天'}
      </button>
      <input type="range" min="0" max="1439" value={minute} aria-label="北京时间" aria-valuetext={hhmm(minute)}
        onChange={e => { simulate(); setMinute(e.target.valueAsNumber) }} />
      <input type="time" aria-label="指定时间" value={hhmm(minute)} onChange={e => {
        if (e.target.value) { simulate(); setMinute(Math.floor(e.target.valueAsNumber / 60000)) }
      }} />
    </div>
    <div className={s.periods} role="group" aria-label="时段">
      {periods.map((p, i) => <button key={p.id} aria-pressed={light.period === p.id}
        onClick={() => { simulate(); setMinute(presets[i]) }}>{p.label}</button>)}
    </div>
    <div className={s.options}>
      <label>日期<input type="date" min="1900-01-01" max="2199-12-31" value={day}
        onChange={e => { if (e.target.value && e.target.validity.valid) pickDate(e.target.value) }} /></label>
      <label>窗景<select value={selection} onChange={e => setSelection(e.target.value as Selection)}>
        {Object.entries(options).map(([id, label]) => <option value={id} key={id}>{label}</option>)}
      </select></label>
      <label>动作<select value={scene} onChange={e => choose(e.target.value as Scene)}>
        {Object.entries(scenes).map(([id, label]) => <option value={id} key={id}>{label}</option>)}
      </select></label>
      <button aria-pressed={listening} onClick={() => {
        if (working) setMusic(!music)
        else choose(listening ? 'reading' : 'listening')
      }}><Headphones size={17} aria-hidden />听歌</button>
    </div>
    <p>点月相或「播放整月」预览每晚 21 点的晴夜。朔为新月，窗外不画月亮。百分比为月面受光比例的估算值，窗中位置和倾角仅作示意。</p>
    <p>点「久坐伸展」可直接试看一次，结束后继续工作。节拍仅用于动画，不读取音频。</p>
    <p>点「睡醒抬头」或从趴睡切到键盘踩奶，看看阿橘慢慢睁眼。摸头和喂鱼干只在本页演示。</p>
    <p>节日按钮会跳到示例日期。修改日期、时间或窗景会进入模拟模式，点「{options.live}」恢复。</p>
  </main>
}
