import { useEffect, useRef, useState } from 'react'
import { canPlay, nextGame, yardDuration, type Yard, type YardAction, type YardPlay } from './deskYard'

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

// One clock alternates a game, a quiet gesture and a rest. A visitor's kick
// replaces the current turn, including when the ball is already rolling.
export function useYardPlay(yard: Yard | undefined, paused: boolean, automatic = true) {
  const [turn, setTurn] = useState<YardPlay & { micro?: Micro }>()
  const last = useRef<YardAction>(undefined)
  const [request, setRequest] = useState<{ action: YardAction; from: number }>()
  const schedule = automatic && !request
  useEffect(() => {
    if (!yard || paused || (request && !canPlay(yard, request.action))) {
      setRequest(undefined)
      if (!yard) last.current = undefined
      return
    }
    const area = yard
    const motion = window.matchMedia('(prefers-reduced-motion: no-preference)')
    let timer: number
    function clear() {
      window.clearTimeout(timer)
      setTurn(undefined)
    }
    function rest() {
      const gestures = ['left', 'tip', 'blink', 'wash', 'loaf'] as const
      const micro = gestures[Math.floor(Math.random() * gestures.length)]
      const duration = microDuration[micro]
      const wait = Math.max(900, (delay(5, 12) - duration) / 2)
      timer = window.setTimeout(() => {
        setTurn({ micro })
        timer = window.setTimeout(() => {
          setTurn(undefined)
          timer = window.setTimeout(() => game(nextGame(area, last.current)), wait)
        }, duration)
      }, wait)
    }
    function game(action: YardAction, from?: number) {
      if (document.hidden) return
      last.current = action === 'chase' ? 'ball' : action
      setTurn({ action, from })
      timer = window.setTimeout(() => {
        setTurn(undefined)
        if (request) setRequest(undefined)
        else rest()
      }, yardDuration[action])
    }
    function start() {
      clear()
      if (!motion.matches) {
        if (request) {
          setTurn(request)
          timer = window.setTimeout(() => setRequest(undefined), 1400)
        }
        return
      }
      if (request?.action) game(request.action, request.from)
      else if (schedule) timer = window.setTimeout(() => game(nextGame(area, last.current)),
        last.current ? delay(5, 12) : delay(1, 2))
    }
    start()
    motion.addEventListener('change', start)
    return () => {
      clear()
      motion.removeEventListener('change', start)
    }
  }, [yard, paused, schedule, request])

  function play(action: YardAction, svg?: SVGSVGElement | null) {
    if (!yard || paused || (action === 'chase' && turn?.action === 'chase')) return
    const ball = svg?.querySelector('[data-yard-ball]')
    const from = ball ? Number(getComputedStyle(ball).getPropertyValue('--desk-roll')) : 0
    setTurn(undefined)
    setRequest({ action, from })
  }
  return { play, turn: yard && !paused ? turn : undefined }
}

// One timer owns both the idle gap and the gesture. Keep cooldowns across
// interruptions, but discard pending starts when the scene loses the stage.
export function useDeskMotion(scene?: string, detail?: Detail, music = false, yawnCue = false) {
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

      function play(slot: { action: Micro; at: number }) {
        if (document.hidden || !motion.matches) return
        const { action } = slot
        const duration = microDuration[action]
        const [, , min, max] = timing[action]
        slot.at = performance.now() + duration + delay(min, max)
        ready.current.set(action, slot.at)
        playing = true
        setCurrent({ scene: activeScene, action, detail, music })
        timer = window.setTimeout(() => {
          clear()
          if (!yawnCue) schedule(nap ? delay(8, 14) : work ? delay(5, 9) : delay(3, 7))
        }, duration)
      }

      function schedule(after: number) {
        const next = slots.reduce((a, b) => a.at < b.at ? a : b)
        // Leave a short pause before longer gestures instead of squeezing
        // in a twitch and making the next gesture wait a full rest cycle.
        const due = Math.max(performance.now() + after, next.at)
        const slot = slots.find(s => s.at <= due + 4000 && microDuration[s.action] >= 2000) ?? next
        timer = window.setTimeout(() => play(slot), Math.max(due, slot.at) - performance.now())
      }
      // A spoken yawn uses the same cooldown as the spontaneous gesture.
      if (yawnCue) {
        if (now >= (ready.current.get('yawn') ?? 0)) play({ action: 'yawn', at: now })
        return
      }
      schedule(0)
    }
    start()
    motion.addEventListener('change', start)
    return () => {
      clear()
      motion.removeEventListener('change', start)
    }
  }, [scene, detail, music, yawnCue])
  return current && current.scene === scene && current.detail === detail && current.music === music
    ? current.action : undefined
}
