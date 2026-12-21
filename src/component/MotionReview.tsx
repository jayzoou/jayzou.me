import { memo, useEffect, useLayoutEffect, useRef, useState, type ComponentProps } from 'react'
import { Fish, Pause, Play, StepBack, StepForward } from 'lucide-react'
import { aimTreat, setFishOrigin } from '../lib/catMotion'
import { microDuration, type Micro } from '../lib/useDeskMotion'
import { microLabels } from '../lib/usePreviewMood'
import { deskEnvironment } from '../lib/deskEnvironment'
import DeskCat from './DeskCat'
import s from './DeskPreview.module.css'

const clips = {
  scene: ['当前动作', 15000], pet: ['摸头', 1200], feed: ['喂鱼', 1200],
  wake: ['睡醒', 2200], stretch: ['伸展', 6000], yarn: ['拨球', 10000],
} as const
const Portrait = memo(DeskCat)
type Clip = keyof typeof clips | Micro
const frameTime = 1000 / 60
const summer = deskEnvironment(Date.parse('2026-06-24T15:30:00+08:00'), false)

// Only mounted in the local simulator. Drive the actual CSS timelines, not
// a copy of the keyframes. Only the bite changes expression within a clip.
export default function MotionReview({ portrait, size, pace, exit, initial, paused }: {
  portrait: ComponentProps<typeof DeskCat>; size: string; pace: string; exit: () => void
  initial: Micro | 'scene'; paused: boolean
}) {
  const cat = useRef<SVGSVGElement>(null)
  const fish = useRef<HTMLButtonElement>(null)
  const [clip, setClip] = useState<Clip>(initial)
  const [side, setSide] = useState(portrait.side ?? 'middle')
  const [time, setTime] = useState(0)
  const [speed, setSpeed] = useState(initial === 'scene' ? .5 : 1)
  const [playing, setPlaying] = useState(true)
  const micro = clip in microDuration ? clip as Micro : undefined
  const duration = micro ? microDuration[micro] : clips[clip as keyof typeof clips][1]
  const frame = Math.round(time / frameTime)
  const mood = clip === 'feed' ? time < 550 ? 'feed' : 'chewing' : clip === 'pet' ? 'pet' : undefined
  const rest = micro ? micro === 'dream' || micro === 'knead' ? 'nap' : undefined
    : clip === 'wake' || clip === 'yarn' || clip === 'stretch' ? clip : portrait.rest
  const room = micro === 'glint' || micro === 'butterfly' ? { light: summer, sky: 'clear' as const } : portrait.room

  useLayoutEffect(() => {
    const svg = cat.current
    if (!svg) return
    if (clip === 'feed' && fish.current) setFishOrigin(svg, fish.current)
    for (const animation of svg.getAnimations({ subtree: true })) {
      if (animation instanceof CSSAnimation) {
        animation.pause()
        const node = animation.effect instanceof KeyframeEffect && animation.effect.target
        animation.currentTime = node && getComputedStyle(node).animationPlayState === 'paused' ? 0 : time
      } else animation.cancel()
    }
    const food = svg.querySelector<SVGGElement>('[data-fish]')
    const mouth = svg.querySelector<SVGGElement>('[data-muzzle]')
    if (food && mouth) aimTreat(food, mouth)
  }, [clip, time, portrait, size, pace, side])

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
        task={micro === 'pencil' ? 'writing' : rest || micro ? undefined : portrait.task}
        activity={micro ? 'article' : portrait.activity} rest={rest} mood={mood}
        working={micro ? micro === 'pencil' : clip === 'wake' || (!rest && portrait.working)}
        listening={!micro && clip !== 'stretch' && clip !== 'yarn' && portrait.listening} />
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
      <div className={s.micro} role="group" aria-label="自然微动作">
        {(Object.keys(microLabels) as Micro[]).map(id =>
          <button key={id} aria-pressed={clip === id} onClick={() => play(id)}>{microLabels[id]}</button>)}
      </div>
      {micro && <div className={s.guide}>{microLabels[micro]} · {rest ? '趴睡' : micro === 'pencil' ? '写博客' : room?.light === summer ? '夏日晴窗' : '书桌旁'} · 每秒 60 帧</div>}
      {clip === 'pet' && <div className={s.tempo}>
        <div className={s.switch} role="group" aria-label="轻抚位置">
          {([['left', '左脸'], ['middle', '额头'], ['right', '右脸']] as const).map(([key, label]) =>
            <button key={key} aria-pressed={side === key} onClick={() => setSide(key)}>{label}</button>)}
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
