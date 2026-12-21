import { memo, useEffect, useLayoutEffect, useRef, useState, type ComponentProps } from 'react'
import { Fish, Pause, Play, StepBack, StepForward } from 'lucide-react'
import { alignContact, playDuration, setFishOrigin } from '../lib/catMotion'
import { microDuration, type Micro } from '../lib/useDeskMotion'
import { stretchDuration } from '../lib/useWorkStretch'
import { canPlay, yardDuration, yardScene, type YardAction } from '../lib/deskYard'
import { microLabels, yardLabels } from '../lib/usePreviewMood'
import { deskEnvironment } from '../lib/deskEnvironment'
import DeskCat from './DeskCat'
import s from './DeskPreview.module.css'

const clips = {
  scene: ['当前动作', 15000], pet: ['摸头', playDuration], feed: ['喂鱼', playDuration],
  wake: ['睡醒', 2200], stretch: ['伸展', stretchDuration], yarn: ['拨球', 10000], work: ['久坐伸展', stretchDuration],
} as const
const Portrait = memo(DeskCat)
export type Clip = keyof typeof clips | Micro | YardAction
const frameTime = 1000 / 60
const summer = { light: deskEnvironment(Date.parse('2026-06-24T15:30:00+08:00'), false), sky: 'clear' } as const
const saturday = { light: deskEnvironment(Date.parse('2026-06-27T15:30:00+08:00'), false), sky: 'clear' } as const
const midnight = { light: deskEnvironment(Date.parse('2026-03-24T01:30:00+08:00'), true), sky: 'clear' } as const

// Only mounted in the local simulator. Drive the actual CSS timelines.
export default function MotionReview({ portrait, size, pace, exit, initial, paused }: {
  portrait: ComponentProps<typeof DeskCat>; size: string; pace: string; exit: () => void
  initial: Clip; paused: boolean
}) {
  const cat = useRef<SVGSVGElement>(null)
  const fish = useRef<HTMLButtonElement>(null)
  const tracks = useRef<CSSAnimation[]>([])
  const [clip, setClip] = useState<Clip>(initial)
  const [side, setSide] = useState(portrait.side ?? 'middle')
  const [time, setTime] = useState(0)
  const [speed, setSpeed] = useState(initial in microDuration ? 1 : .5)
  const [playing, setPlaying] = useState(true)
  const micro = clip in microDuration ? clip as Micro : undefined
  const game = clip in yardDuration ? clip as YardAction : undefined
  const duration = game ? yardDuration[game] : micro ? microDuration[micro] : clips[clip as keyof typeof clips][1]
  const frame = Math.round(time / frameTime)
  const mood = clip === 'feed' || clip === 'pet' ? clip : undefined
  const rest = game || micro || clip === 'work' ? micro === 'dream' || micro === 'knead' ? 'nap' : undefined
    : clip === 'wake' || clip === 'yarn' || clip === 'stretch' ? clip : portrait.rest
  const yawn = micro === 'yawn'
  const yard = portrait.room && yardScene(portrait.room.light, portrait.room.sky)
  const keepYard = yard && game && canPlay(yard, game)
  const room = game ? keepYard ? portrait.room : saturday : micro === 'glint' || micro === 'butterfly' ? summer
    : yawn && !portrait.room?.light.yawn ? midnight : portrait.room
  const setting = yawn ? '凌晨工作' : rest ? '趴睡' : micro === 'pencil' ? '写博客' : room === summer ? '夏日晴窗' : '书桌旁'

  // Discover tracks only when the portrait changes. Seeking should not
  // traverse the scene or force a computed-style read per track per frame.
  useLayoutEffect(() => {
    const svg = cat.current
    if (!svg) return
    tracks.current = []
    for (const animation of svg.getAnimations({ subtree: true })) {
      if (animation instanceof CSSAnimation) {
        animation.pause()
        const node = animation.effect instanceof KeyframeEffect && animation.effect.target
        if (node && getComputedStyle(node).animationPlayState === 'paused') animation.currentTime = 0
        else tracks.current.push(animation)
      } else animation.cancel()
    }
    const button = fish.current
    if (clip !== 'feed' || !button) return
    const reposition = () => setFishOrigin(svg, button)
    reposition()
    window.addEventListener('resize', reposition)
    return () => window.removeEventListener('resize', reposition)
  }, [clip, portrait, size, pace, side])

  useLayoutEffect(() => {
    for (const animation of tracks.current) animation.currentTime = time
    const svg = cat.current
    if (!svg || !mood) return
    const overlay = svg.querySelector<SVGGElement>('[data-fish], [data-hand]')
    const anchor = svg.querySelector<SVGGElement>(clip === 'pet' ? '[data-face]' : '[data-muzzle]')
    if (overlay && anchor) alignContact(overlay, anchor)
  })

  const running = playing && time < duration
  useEffect(() => {
    if (!running || paused) return
    let last = performance.now()
    let frame: number
    function tick(now: number) {
      const delta = Math.min(80, Math.max(0, now - last)) * speed
      last = now
      setTime(previous => Math.min(duration, previous + delta))
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [running, speed, duration, paused])

  function seek(next: number) {
    setPlaying(false)
    setTime(Math.max(0, Math.min(next, duration)))
  }

  function play(id: Clip) {
    setClip(id)
    setTime(0)
    setPlaying(true)
  }

  return <>
    <div className={s.frame} data-size={size} data-pace={pace}>
      <Portrait {...portrait} key={clip} ref={cat} side={side} review={micro ?? 'scene'} room={room}
        yard={game ? { action: game } : mood || clip === 'scene' ? portrait.yard : undefined}
        task={micro === 'pencil' ? 'writing' : game || rest || (micro && !yawn) ? undefined : portrait.task}
        activity={micro ? 'article' : portrait.activity} rest={rest} mood={mood}
        stretching={clip === 'work'}
        working={game ? false : micro ? yawn || micro === 'pencil' : clip === 'work' || clip === 'wake' || (!rest && portrait.working)}
        listening={!game && (!micro || yawn) && clip !== 'stretch' && clip !== 'yarn' && portrait.listening} />
    </div>
    <div className={s.review} role="group" aria-label="逐帧检查">
      <div className={s.scrub}>
        <button aria-label="上一帧" onClick={() => seek((frame - 1) * frameTime)}><StepBack size={15} /></button>
        <button aria-label={running ? '暂停动作' : '播放动作'} onClick={() => {
          if (time >= duration) setTime(0)
          setPlaying(!running)
        }}>{running ? <Pause size={16} /> : <Play size={16} />}</button>
        <button aria-label="下一帧" onClick={() => seek((frame + 1) * frameTime)}><StepForward size={15} /></button>
        <input type="range" min="0" max={duration} step="1" value={Math.round(time)} aria-label="动作进度"
          onChange={e => seek(e.target.valueAsNumber)} />
        <output>{(time / 1000).toFixed(3)} s<br />第 {frame} 帧</output>
      </div>
      <div className={s.clips}>
        {(Object.keys(clips) as (keyof typeof clips)[]).map(id => <button key={id} ref={id === 'feed' ? fish : undefined}
          aria-pressed={clip === id} onClick={() => play(id)}>
          {id === 'feed' && <Fish size={14} />}{clips[id][0]}
        </button>)}
      </div>
      <div className={s.games} role="group" aria-label="小院玩耍">
        {(Object.keys(yardLabels) as YardAction[]).map(id =>
          <button key={id} aria-pressed={clip === id} onClick={() => play(id)}>{yardLabels[id]}</button>)}
      </div>
      <div className={s.micro} role="group" aria-label="自然微动作">
        {(Object.keys(microLabels) as Micro[]).map(id =>
          <button key={id} aria-pressed={clip === id} onClick={() => play(id)}>{microLabels[id]}</button>)}
      </div>
      {micro && <div className={s.guide}>{microLabels[micro]} · {setting} · 每秒 60 帧</div>}
      {clip === 'pet' && <div className={s.tempo}>
        <div className={s.switch} role="group" aria-label="轻抚位置">
          {([['left-ear', '左耳'], ['left', '左脸'], ['middle', '额头'], ['right', '右脸'], ['right-ear', '右耳']] as const).map(([key, label]) =>
            <button key={key} aria-pressed={side === key} onClick={() => {
              setSide(key)
              if (time >= duration) play('pet')
            }}>{label}</button>)}
        </div>
      </div>}
      <div className={s.tempo}>
        <div className={s.switch}>
          {[.25, .5, 1].map(value => <button key={value} aria-pressed={speed === value}
            onClick={() => setSpeed(value)}>{value}×</button>)}
        </div>
        <button onClick={exit}>退出慢放</button>
      </div>
    </div>
  </>
}
