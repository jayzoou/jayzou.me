import { useEffect, useState, type CSSProperties } from 'react'

export const stretchDuration = 6000
export const stretchStyle: CSSProperties & { '--stretch-time': string } = { '--stretch-time': stretchDuration + 'ms' }

// A cue can span multiple snapshots. Play once on its rising edge. The preview
// uses increasing numbers to replay the same gesture without sending a cue.
export function useWorkStretch(cue: boolean | number, interrupted: boolean) {
  const [active, setActive] = useState(false)
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: no-preference)')
    if (cue && motion.matches && !document.hidden) setActive(true)
  }, [cue])
  // A late subscriber can receive the trailing edge before the gesture ends.
  useEffect(() => {
    if (!active) return
    const motion = window.matchMedia('(prefers-reduced-motion: no-preference)')
    const stop = () => setActive(false)
    const timer = window.setTimeout(stop, stretchDuration)
    motion.addEventListener('change', stop)
    document.addEventListener('visibilitychange', stop)
    return () => {
      window.clearTimeout(timer)
      motion.removeEventListener('change', stop)
      document.removeEventListener('visibilitychange', stop)
    }
  }, [active])
  useEffect(() => {
    if (interrupted) setActive(false)
  }, [cue, interrupted])
  return active && !interrupted
}
