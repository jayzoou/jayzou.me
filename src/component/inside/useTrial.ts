import { useLayoutEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'

// Only committed demo values live here. No storage, requests or URL payloads.
// The editor keeps unsaved input in component state. Reloading starts fresh.
type Trial = {
  manuscript: { title: string; body: string; revision: number }
  mode: number
  counts: number[]
  likes: number[]
  evidenceEntry?: string
  evidenceChoice?: { revision: number; index: number; model: boolean }
  [name: `sample:${string}`]: boolean
  [name: `stream:${string}`]: number
  image: boolean
  working: boolean
  direction: number
  step: number
  blend: number
  intersection: boolean
  bend: number
  links: boolean
  rotation: number
  article: boolean
  selected: number
  raw: boolean
  trace: number
  details: boolean
  tex: boolean
  diagram: boolean
  [name: `more:${string}` | `recipe:${string}`]: boolean
}
const visits = new Map<string, Partial<Trial>>()

let sequence = 0
// A replay keeps the manuscript, but none of the buttons, stream offsets or failures.
export function replayWith(manuscript: Trial['manuscript']) {
  const key = 'replay-' + Date.now() + '-' + ++sequence
  visits.set(key, { manuscript })
  return key
}

export function useTrial<K extends keyof Trial>(field: K, initial: Trial[K]) {
  const { key: entry, state } = useLocation()
  // A guided visit can span several replaced URLs and a detour through an example.
  const key = typeof state?.insideVisit === 'string' ? state.insideVisit : entry
  const [value, set] = useState<Trial[K]>(() => visits.get(key)?.[field] ?? initial)
  useLayoutEffect(() => {
    const visit = visits.get(key) ?? {}
    visit[field] = value
    visits.set(key, visit)
    if (visits.size > 64) visits.delete(visits.keys().next().value!)
  }, [field, key, value])
  return [value, set] as const
}
