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

// Milliseconds shared by CSS, the scheduler and the local frame viewer.
export const microDuration = {
  blink: 1900, left: 950, right: 950, tip: 1600, wash: 4200, loaf: 5400,
  dream: 1400, knead: 3300, glint: 3000, butterfly: 2800, pencil: 2200, yawn: 2250,
}
export type Micro = keyof typeof microDuration
type Detail = 'glint' | 'butterfly' | 'yawn'

// Seconds until a first opportunity, then seconds of cooldown after the
// gesture. Randomize both so ears, paws and tail don't take turns in a loop.
const timing: Record<Micro, [number, number, number, number]> = {
  blink: [1.7, 1.7, 24, 43],
  left: [4, 16, 18, 36],
  right: [4, 16, 18, 36],
  tip: [6, 18, 14, 26],
  wash: [7, 11, 44, 75],
  loaf: [19, 35, 48, 80],
  dream: [5, 14, 24, 43],
  knead: [9, 24, 46, 76],
  glint: [14, 29, 38, 64],
  butterfly: [14, 29, 38, 64],
  pencil: [8, 12, 32, 52],
  yawn: [11, 17, 52, 85],
}
const delay = (min: number, max: number) => (min + Math.random() * (max - min)) * 1000

// One timer owns both the idle gap and the gesture. Keep cooldowns across
// interruptions, but discard pending starts when the scene loses the stage.
export function useDeskMotion(scene?: string, detail?: Detail, music = false) {
  const [current, setCurrent] = useState<{ scene: string; action: Micro; detail?: Detail; music: boolean }>()
  const ready = useRef(new Map<Micro, number>())
  useEffect(() => {
    if (!scene) return
    const activeScene = scene
    const motion = window.matchMedia('(prefers-reduced-motion: no-preference)')
    const nap = scene === 'nap'
    const work = ['coding', 'writing', 'testing', 'deploying'].includes(scene)
    const actions: Micro[] = ['left', 'right']
    if (nap) actions.push('dream', 'knead')
    else {
      if (!work) actions.push('blink')
      if (!music) actions.push('tip')
      if (!work && !music) actions.push('wash', 'loaf')
      if (scene === 'writing') actions.push('pencil')
      if (detail) actions.push(detail)
    }

    let timer: number
    let playing = false
    function clear() {
      window.clearTimeout(timer)
      if (playing) setCurrent(undefined)
      playing = false
    }
    function start() {
      clear()
      if (!motion.matches || document.hidden) return
      const now = performance.now()
      const slots = actions.map(action => {
        const [min, max] = timing[action]
        return { action, at: Math.max(now + delay(min, max), ready.current.get(action) ?? 0) }
      })

      function schedule(after: number) {
        const next = slots.reduce((a, b) => a.at < b.at ? a : b)
        // Leave a short pause before longer gestures instead of squeezing
        // in a twitch and making the next gesture wait a full rest cycle.
        const due = Math.max(performance.now() + after, next.at)
        const slot = slots.find(s => s.at <= due + 4000 && microDuration[s.action] >= 2000) ?? next
        const { action } = slot
        timer = window.setTimeout(() => {
          if (document.hidden || !motion.matches) return
          const duration = microDuration[action]
          const [, , min, max] = timing[action]
          const end = performance.now() + duration
          slot.at = end + delay(min, max)
          ready.current.set(action, slot.at)
          playing = true
          setCurrent({ scene: activeScene, action, detail, music })
          timer = window.setTimeout(() => {
            clear()
            schedule(nap ? delay(8, 14) : work ? delay(5, 9) : delay(3, 7))
          }, duration)
        }, Math.max(due, slot.at) - performance.now())
      }
      schedule(0)
    }
    start()
    motion.addEventListener('change', start)
    return () => {
      clear()
      motion.removeEventListener('change', start)
    }
  }, [scene, detail, music])
  return current && current.scene === scene && current.detail === detail && current.music === music
    ? current.action : undefined
}
