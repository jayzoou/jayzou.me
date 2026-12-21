import { useEffect, useRef, useState } from 'react'

// The invitation needs most of the portrait in view. Even a sliver is enough
// to keep the scene moving. Neither threshold changes the presence signal.
export function useDeskVisibility() {
  const target = useRef<HTMLDivElement>(null)
  const [visibility, setVisibility] = useState<'hidden' | 'partial' | 'visible'>('partial')
  useEffect(() => {
    const node = target.current
    if (!node) return
    let ratio = 0
    const update = () => setVisibility(document.hidden || !ratio ? 'hidden' : ratio >= .75 ? 'visible' : 'partial')
    const observer = new IntersectionObserver(([entry]) => {
      ratio = entry.intersectionRatio
      update()
    }, { threshold: [0, .001, .75] })
    observer.observe(node)
    document.addEventListener('visibilitychange', update)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  return { target, visibility }
}

// Milliseconds shared by the CSS tracks, the scheduler and frame review.
export const microDuration = {
  blink: 1900, left: 950, right: 950, tip: 1600, wash: 4200, loaf: 5400,
  dream: 1400, knead: 3300, glint: 3000, butterfly: 2800, pencil: 2200,
}
export type Micro = keyof typeof microDuration

const sequences = {
  quiet: ['blink', 'left', 'wash', 'tip', 'blink', 'right', 'loaf', 'tip'],
  nap: ['dream', 'left', 'knead', 'right'],
  work: ['left', 'blink', 'tip', 'right', 'blink'],
  music: ['blink', 'right', 'blink', 'left'],
  writing: ['right', 'blink', 'pencil', 'left', 'tip', 'blink'],
} as const

// One pending timeout, with a rest between gestures. Losing the stage cancels
// the current turn. No accumulated work is replayed on return.
export function useDeskMotion(mode?: keyof typeof sequences, detail?: 'glint' | 'butterfly') {
  const [current, setCurrent] = useState<{ mode: typeof mode; action: Micro }>()
  const turn = useRef(0)
  useEffect(() => {
    if (!mode) return
    const sequence = sequences[mode]
    const motion = window.matchMedia('(prefers-reduced-motion: no-preference)')
    let timer: number
    function next() {
      const index = turn.current++ % sequence.length
      const action = mode === 'quiet' && index === 3 && detail ? detail : sequence[index]
      setCurrent({ mode, action })
      timer = window.setTimeout(() => {
        setCurrent(undefined)
        const breakTime = mode === 'nap' ? 9000 : 3600
        timer = window.setTimeout(next, breakTime + Math.random() * 4200)
      }, microDuration[action])
    }
    function reset() {
      window.clearTimeout(timer)
      setCurrent(undefined)
    }
    function start() {
      reset()
      if (motion.matches) timer = window.setTimeout(next, mode === 'nap' ? 4800 : 1700)
    }
    start()
    motion.addEventListener('change', start)
    return () => {
      motion.removeEventListener('change', start)
      reset()
    }
  }, [mode, detail])
  return current?.mode === mode ? current?.action : undefined
}
