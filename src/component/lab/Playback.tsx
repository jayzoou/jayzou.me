import { useContext, useEffect, useState, useRef, type Ref } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-react'
import { lessonMode } from '../posts/event-loop/lessonMode'
import './playback.css'

type Position = {
  step: number
  last: number
  label: string
  previous?: string
  next?: string
  count?: string
  seek: (value: number) => void
}

export function PlaybackBar({ step, last, label, seek, playing, toggle, start = '播放', previous = '上一步', next = '下一步', reset, count, valueText, barRef }: Position & {
  playing: boolean; toggle: () => void; start?: string; reset?: string; valueText?: string; barRef?: Ref<HTMLDivElement>
}) {
  const end = step >= last
  const action = end ? '重播' : playing ? '暂停' : start
  const Icon = end ? RotateCcw : playing ? Pause : Play
  return <div ref={barRef} className="lab-playback" role="group" aria-label={label + '控制'}>
    <button type="button" className="play-toggle" onClick={toggle} disabled={!last} title={action} aria-label={action}>
      <Icon size={16} aria-hidden /><span>{action}</span>
    </button>
    <button type="button" disabled={!step} aria-label={previous} title={previous} onClick={() => seek(step - 1)}>
      <ChevronLeft size={19} aria-hidden />
    </button>
    <input type="range" aria-label={label} min={0} max={last} value={step}
      aria-valuetext={valueText ?? count ?? (step ? `第 ${step} 步，共 ${last} 步` : `起点，共 ${last} 步`)} onChange={event => seek(event.currentTarget.valueAsNumber)} />
    <button type="button" disabled={end} aria-label={next} title={next} onClick={() => seek(step + 1)}>
      <ChevronRight size={19} aria-hidden />
    </button>
    {reset && <button type="button" aria-label={reset} title={reset} onClick={() => seek(0)}><RotateCcw size={16} aria-hidden /></button>}
    <small aria-hidden="true">{count ?? `${step} / ${last}`}</small>
  </div>
}

// Most lessons own just the frame. Vue can also start the timer from its simulated shop.
export function Playback({ step, last, label, seek, delay = 1150, control, start, ...labels }: Position & {
  delay?: number; control?: { playing: boolean; play: (on: boolean) => void }; start?: string
}) {
  const [running, setRunning] = useState(false)
  const playing = control?.playing ?? running
  const play = control?.play ?? setRunning
  const mode = useContext(lessonMode)
  const bar = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!playing) return
    if (mode === 'read' || step >= last) { play(false); return }
    const timer = window.setTimeout(() => {
      seek(step + 1)
      if (step + 1 >= last) play(false)
    }, delay)
    // Moving focus into a map pauses the article, not the player inside the map.
    const pause = () => play(false)
    const onFocus = (event: FocusEvent) => {
      const dialog = event.target instanceof Element && event.target.closest('dialog.lesson-map')
      if (dialog && !dialog.contains(bar.current)) pause()
    }
    document.addEventListener('focusin', onFocus)
    document.addEventListener('visibilitychange', pause)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('focusin', onFocus)
      document.removeEventListener('visibilitychange', pause)
    }
  }, [mode, step, last, playing, play, seek, delay])
  return <PlaybackBar {...labels} barRef={bar} step={step} last={last} label={label} playing={playing} start={start}
    seek={value => { play(false); seek(value) }} toggle={() => {
      if (step >= last) seek(0)
      play(!playing)
    }} />
}
