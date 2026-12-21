import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Cat, ChevronDown, Fish, Monitor, Pause, PawPrint, Play, RotateCcw, Smartphone, ZoomIn } from 'lucide-react'
import type { CatAction } from '../../shared/deskCat'
import { usePreviewMood } from '../lib/usePreviewMood'
import { useDeskMotion, useDeskVisibility, type Micro } from '../lib/useDeskMotion'
import { petSide, setFishOrigin, type PetSide } from '../lib/catMotion'
import { deskEnvironment } from '../lib/deskEnvironment'
import DeskStatus from './DeskStatus'
import DeskCat from './DeskCat'
import DeskRoom from './DeskRoom'
import desk from './HomeActivity.module.css'
import s from './DeskComparison.module.css'

const layouts = [
  ['A', '极简工作台', '细桌沿，保留原有留白'],
  ['B', '半开放式房间', '小窗、吊盆与局部光线'],
  ['C', '完整房间', '低饱和墙面、窗框与木桌'],
] as const
const portraits = [
  ['A', '原版', '原有姿态和动作'],
  ['B', '灵动版', '视线先动，耳朵和前爪跟上'],
  ['C', '轻盈版', '坐得更挺，尾巴卷起，窗景变淡'],
  ['D', '自然版', '保留肩背宽度，头稍小，尾尖轻卷'],
] as const
const settings = [
  ['春日晴天', '2026-03-24T10:15', 'clear'],
  ['夏日阴天', '2026-07-15T14:30', 'overcast'],
  ['秋日黄昏', '2026-10-15T17:40', 'clear'],
  ['雨夜', '2026-07-16T20:30', 'rain'],
  ['深夜满月', '2026-12-24T22:30', 'clear'],
  ['圣诞雪夜', '2026-12-25T23:15', 'snow'],
] as const
const tasks = {
  coding: '正在用 Codex 工作', writing: '正在写博客', testing: '正在测试', deploying: '正在部署',
}
const scenes = { ...tasks, listening: '只听音乐', reading: '看书', gardening: '发呆看蝴蝶', yarn: '玩毛线球', nap: '趴睡' }
type Scene = keyof typeof scenes
const songs = [
  ['晴天', '周杰伦'],
  ['在漫长的雨夜里等待天亮的那一刻 · Live 2026', '歌手甲 / 歌手乙 / 伴奏与合声团队'],
]
const samples = ['从浏览器输入网址到页面显示', '理解 JavaScript 的事件循环']

function snapshot(scene: Scene, setting: number, song: number) {
  const [, stamp, sky] = settings[setting]
  const working = scene in tasks
  const listening = scene === 'listening' || (working && song > 0)
  const task = scene === 'writing' || scene === 'testing' || scene === 'deploying' ? scene : undefined
  const rest = scene === 'nap' || scene === 'yarn' ? scene : undefined
  const light = deskEnvironment(Date.parse(stamp + ':00+08:00'), working)
  const [title, artist] = songs[Math.max(0, song - 1)]
  return { scene, working, listening, task, rest, room: { light, sky }, title, artist }
}

interface SampleProps {
  data: ReturnType<typeof snapshot>
  version: typeof portraits[number][0] | typeof layouts[number][0]
  clip?: Micro | 'scene'
  paused: boolean
  mood?: CatAction
  side: PetSide
  play: (action: CatAction, side?: PetSide) => void
  open: boolean
  toggle: () => void
}

// Use the site's real container queries, controls and cat. Do not mount any
// presence readers, interaction counters or router in this local comparison.
function Sample({ data, version, clip, paused, mood, side, play, open, toggle }: SampleProps) {
  const cat = useRef<SVGSVGElement>(null)
  const fish = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    if (mood === 'feed' && fish.current) setFishOrigin(cat.current, fish.current)
  }, [mood])
  const { working, listening, task, rest, room, title, artist } = data
  const frame = clip ? undefined : {
    viewBox: '-24 -4 164 74',
    backdrop: version === 'A' ? undefined : <DeskRoom {...room} enclosed={version === 'C'} />,
  }
  return <div className={desk.desk} data-version={version} onKeyDown={e => {
    if (open && e.key === 'Escape') toggle()
  }}>
    <div className={desk.play}>
      <button className={desk.portrait} type="button" aria-label="摸摸阿橘的头" onClick={event => play('pet', petSide(cat.current, event))}>
        <DeskCat ref={cat} side={side} working={working} task={task} listening={listening} paused={paused}
          activity={data.scene === 'gardening' ? 'created' : 'article'} rest={rest} room={room}
          frame={frame} portrait={clip ? version : undefined} review={mood ? undefined : clip} mood={mood} open={open} />
      </button>
      <div className={desk.actions}>
        <button type="button" onClick={() => play('pet')} data-state={mood === 'pet' ? 'playing' : undefined}>
          <span><PawPrint className={desk.paw} size={16} aria-hidden />摸一摸</span>
        </button>
        <button ref={fish} type="button" onClick={() => play('feed')} data-state={mood === 'feed' ? 'playing' : undefined}>
          <span><Fish className={desk.fish} size={17} aria-hidden />喂鱼干</span>
        </button>
      </div>
    </div>
    <details open={open}>
      <summary onClick={e => { e.preventDefault(); toggle() }}>
        {working || listening ? <DeskStatus working={working} task={task} track={listening ? { title, artist } : undefined} /> :
          <span><span className={desk.meta}>精选文章</span><span className={desk.headline}>{samples[0]}</span></span>}
        <span className={desk.more}><span>{open ? '收起动态' : '最近动态'}</span><ChevronDown size={17} aria-hidden /></span>
      </summary>
      <ul className={s.recent} aria-label="示例动态">
        {samples.map(text => <li key={text}>{text}</li>)}
      </ul>
    </details>
  </div>
}

// All sizes and versions get the very same micro gesture, including its
// random dwell time. Replaying the scene restarts the sequence at turn zero.
function Rows({ mode, paused, cats, ...props }: Omit<SampleProps, 'version' | 'clip'> & {
  mode: 'desktop' | 'mobile' | 'both' | 'zoom'; cats: boolean
}) {
  const { scene, working, listening, room } = props.data
  const active = cats && !paused && !props.mood && !props.open && scene !== 'yarn'
  const sunny = !working && !listening && room.sky === 'clear' && !room.light.night
  const micro = useDeskMotion(active ? scene : undefined, sunny ? 'glint' : undefined, listening)
  const [clip, setClip] = useState<Micro | 'scene'>('scene')
  useLayoutEffect(() => {
    if (!paused) setClip(micro ?? 'scene')
  }, [paused, micro])
  return (cats ? portraits : layouts).map(([letter, name, description]) => <section className={s.row} key={letter}>
    <h2><b>{letter}</b>{name}<span>{description}</span></h2>
    <Sample {...props} paused={paused} version={letter} clip={cats ? clip : undefined} />
    {mode === 'both' && <Sample {...props} paused={paused} version={letter} clip={cats ? clip : undefined} />}
  </section>)
}

export default function DeskComparison() {
  const [cats, setCats] = useState(true)
  const [zoom, setZoom] = useState(false)
  const [replay, setReplay] = useState(0)
  const [scene, setScene] = useState<Scene>('coding')
  const [setting, setSetting] = useState(0)
  const [song, setSong] = useState(0)
  const [phone, setPhone] = useState(375)
  const [paused, setPaused] = useState(false)
  const [open, setOpen] = useState(false)
  const [mood, setMood] = usePreviewMood()
  const [side, setSide] = useState<PetSide>('middle')
  const [device, setDevice] = useState<'desktop' | 'mobile'>()
  const [width, setWidth] = useState(0)
  const { target: canvas, visibility } = useDeskVisibility()
  const idle = paused || visibility === 'hidden'
  const data = snapshot(scene, setting, song)
  const both = width >= 704 + 24 + phone - 32
  const mode = zoom ? 'zoom' : both ? 'both' : device ?? (width >= 704 ? 'desktop' : 'mobile')

  useEffect(() => {
    const previous = document.title
    document.title = '阿橘的工作台 · 版本对比'
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)))
    if (canvas.current) observer.observe(canvas.current)
    if (window.innerWidth <= 430) setPhone(window.innerWidth)
    return () => {
      observer.disconnect()
      document.title = previous
    }
  }, [canvas])
  function play(action: CatAction, direction: PetSide = 'middle') {
    if (mood) return
    setPaused(false)
    setSide(direction)
    setMood(action)
  }
  function restart() {
    setReplay(value => value + 1)
    setPaused(false)
    setMood(undefined)
  }
  const props = { data, mood, side, play, open, toggle: () => setOpen(value => !value) }
  const phoneWidth = phone - 32
  const columns = mode === 'zoom' ? undefined : mode === 'both' ? `704px ${phoneWidth}px` : mode === 'desktop' ? '704px' : phoneWidth + 'px'
  return <main className={s.page}>
    <header className={s.header}>
      <Cat size={26} aria-hidden />
      <h1>阿橘的工作台</h1>
      <span>本地对比</span>
      <button className={s.pause} aria-pressed={paused} onClick={() => { setMood(undefined); setPaused(!paused) }}>
        {paused ? <Play size={15} /> : <Pause size={15} />}{paused ? '继续动画' : '暂停动画'}
      </button>
      <button aria-label="同步重播" title="同步重播" onClick={restart}><RotateCcw size={16} /></button>
    </header>
    <div className={s.tools}>
      <div role="group" aria-label="对比内容">
        <button aria-pressed={cats} onClick={() => { setCats(true); restart() }}>阿橘动作</button>
        <button aria-pressed={!cats} onClick={() => { setCats(false); restart() }}>房间布局</button>
      </div>
      <button aria-pressed={zoom} onClick={() => setZoom(!zoom)}><ZoomIn size={16} />{zoom ? '原尺寸' : '放大对照'}</button>
    </div>
    <div className={s.controls}>
      <label>状态<select value={scene} onChange={e => {
        setMood(undefined)
        setScene(e.target.value as Scene)
        if (e.target.value === 'listening' && !song) setSong(1)
      }}>
        {Object.entries(scenes).map(([key, text]) => <option key={key} value={key}>{key === 'coding' ? 'Codex 工作' : text}</option>)}
      </select></label>
      <label>环境<select value={setting} onChange={e => setSetting(Number(e.target.value))}>
        {settings.map(([text, time], i) => <option key={time} value={i}>{text} · {time.slice(-5)}</option>)}
      </select></label>
      <label>音乐<select disabled={!data.working && scene !== 'listening'} value={data.listening ? song : 0} onChange={e => setSong(Number(e.target.value))}>
        {scene !== 'listening' && <option value={0}>不播放</option>}
        <option value={1}>晴天 · 周杰伦</option><option value={2}>长歌名示例</option>
      </select></label>
      <label>手机宽度<select disabled={zoom} value={phone} onChange={e => { setPhone(Number(e.target.value)); setDevice('mobile') }}>
        {Array.from(new Set([320, 375, 390, 430, phone])).sort((a, b) => a - b).map(value => <option key={value} value={value}>{value} px</option>)}
      </select></label>
    </div>
    {!both && !zoom && <div className={s.devices} role="group" aria-label="查看设备">
      <button aria-pressed={mode === 'desktop'} onClick={() => setDevice('desktop')}><Monitor size={16} />桌面端</button>
      <button aria-pressed={mode === 'mobile'} onClick={() => setDevice('mobile')}><Smartphone size={16} />手机端</button>
    </div>}
    <div className={s.canvas} ref={canvas}>
      <div className={s.board} style={{ gridTemplateColumns: columns }} data-paused={idle || undefined} data-mode={mode}
        key={[scene, setting, song, mode, replay].join('-')}>
        {!zoom && mode !== 'mobile' && <div className={s.size}><Monitor size={16} />桌面端 <span>卡片宽 704 px</span></div>}
        {!zoom && mode !== 'desktop' && <div className={s.size}><Smartphone size={16} />手机端 <span>卡片宽 {phoneWidth} px</span></div>}
        <Rows {...props} cats={cats} paused={idle} mode={mode} />
      </div>
    </div>
    <footer className={s.foot}>
      {!zoom && width < (mode === 'desktop' ? 704 : phoneWidth) && <p>左右滑动查看完整宽度。</p>}
      <p>各版共用本地模拟数据。点任意一只阿橘，其他版本也会一起回应。</p>
    </footer>
  </main>
}
