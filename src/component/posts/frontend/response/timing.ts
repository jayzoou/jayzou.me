import { useEffect, useRef, useState } from 'react'

export type Entry = {
  name: string
  start: number
  id: number
  input: number
  work: number
  presentation: number
  duration: number
}

export const ms = (value: number) => value.toFixed(1) + ' ms'

// Intentional, fixed-duration main-thread work triggered only by the reader.
export function calculate() {
  const until = performance.now() + 160
  while (performance.now() < until) { /* simulate synchronous precomputation */ }
}

export function useTimings() {
  const button = useRef<HTMLButtonElement>(null)
  const [entries, setEntries] = useState<Entry[]>([])
  const stamps = useRef(new Map<string, number>())
  const [supported, setSupported] = useState<boolean>()
  useEffect(() => {
    if (!window.PerformanceObserver?.supportedEntryTypes?.includes('event') || !window.PerformanceEventTiming) {
      setSupported(false)
      return
    }
    const observer = new PerformanceObserver(list => {
      const added: Entry[] = []
      for (const e of list.getEntries()) {
        if (!(e instanceof PerformanceEventTiming) || e.target !== button.current) continue
        if (!['click', 'pointerdown', 'pointerup'].includes(e.name)) continue
        added.push({
          name: e.name, start: e.startTime, duration: e.duration,
          id: 'interactionId' in e && typeof e.interactionId === 'number' ? e.interactionId : 0,
          input: e.processingStart - e.startTime,
          work: e.processingEnd - e.processingStart,
          // duration is rounded to 8 ms. Never display a negative wait.
          presentation: Math.max(0, e.startTime + e.duration - e.processingEnd),
        })
      }
      if (added.length) {
        const saved = [...stamps.current.values()]
        setEntries(old => [...old, ...added].filter(entry => saved.some(stamp => Math.abs(entry.start - stamp) < 1)))
      }
    })
    const options = { type: 'event', durationThreshold: 16 }
    observer.observe(options)
    setSupported(true)
    return () => observer.disconnect()
  }, [])
  // Match the native timestamp as well as the name and target. A fast click may have no entry.
  function find(name: string, stamp: number) {
    return entries.find(e => e.name === name && Math.abs(e.start - stamp) < 1)
  }
  function remember(key: string, stamp: number) {
    stamps.current.set(key, stamp)
  }
  return { button, find, remember, supported }
}
