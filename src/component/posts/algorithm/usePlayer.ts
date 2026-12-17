import { createContext, useContext, useEffect, useState } from 'react'
import { lessonMode } from '../event-loop/lessonMode'

export const mapOpen = createContext(false)

export function usePlayer(last: number, initial = 0) {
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
    const timer = window.setTimeout(() => set(index + 1), 1150)
    return () => window.clearTimeout(timer)
  }, [index, done, mode, browsing, playing])
  function go(to: number, message = '') {
    explain(message)
    play(false)
    set(Math.max(0, Math.min(to, last)))
  }
  return { index, last, done, playing, hint, go, toggle() {
    explain('')
    if (done) set(0)
    play(!playing)
  } }
}
