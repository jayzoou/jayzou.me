import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { lessonMode } from '../event-loop/lessonMode'

export const mapOpen = createContext(false)

export function usePlayer(last: number, initial = 0, delay = 1150) {
  const mode = useContext(lessonMode)
  const browsing = useContext(mapOpen)
  const [index, set] = useState(initial)
  const [playing, play] = useState(false)
  const [hint, explain] = useState('')
  const done = index >= last
  useEffect(() => {
    if (done || mode === 'read' || browsing) {
      play(false)
      return
    }
    if (!playing) return
    const timer = window.setTimeout(() => set(index + 1), delay)
    return () => window.clearTimeout(timer)
  }, [index, done, mode, browsing, playing, delay])
  const go = useCallback((to: number, message = '') => {
    explain(message)
    play(false)
    set(Math.max(0, Math.min(to, last)))
  }, [last])
  return { index, last, done, playing, hint, go, start(at = 0) {
    go(at)
    play(true)
  }, toggle() {
    explain('')
    if (done) set(0)
    play(!playing)
  } }
}
