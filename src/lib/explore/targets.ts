import type { ExploreContext } from '../../../shared/explore/context'
import { useEffect, useState, type RefObject } from 'react'
import type { FeatureId } from '../../../shared/explore/features'

export type Readings = Readonly<Record<string, string>>
export type Reader = () => Readings
export interface Target {
  feature: FeatureId
  instance: string
  element: Element
  label: Exclude<ExploreContext['target'], '独立实验'>
  observe: (receive: (values: Readings) => void) => () => void
}

let serial = 0
let mounted: Target[] = []
const listeners = new Set<() => void>()
export const targets = {
  snapshot: () => mounted,
  subscribe(notify: () => void) {
    listeners.add(notify)
    return () => { listeners.delete(notify) }
  },
}

function register(target: Target) {
  mounted = [...mounted, target]
  listeners.forEach(notify => notify())
  return () => {
    mounted = mounted.filter(item => item !== target)
    listeners.forEach(notify => notify())
  }
}

// Source components publish from their existing event handlers. Only the selected probe
// samples those readings. No second mouse listener, polling loop or global React state.
function createProbe() {
  let latest: Reader | undefined
  const observers = new Set<() => void>()
  function publish(read: Reader) {
    latest = read
    observers.forEach(receive => receive())
  }
  function observe(receive: (values: Readings) => void) {
    let timer: number | undefined
    let last = -Infinity
    function sample() {
      timer = undefined
      last = performance.now()
      if (latest) receive(latest())
    }
    function schedule() {
      if (timer !== undefined) return
      const delay = last + 100 - performance.now()
      if (delay <= 0) sample()
      else timer = window.setTimeout(sample, delay)
    }
    observers.add(schedule)
    if (latest) sample()
    return () => {
      clearTimeout(timer)
      observers.delete(schedule)
    }
  }
  return { publish, observe, active: () => observers.size > 0 }
}

export function useExploreTarget(feature: FeatureId, label: Target['label'], ref: RefObject<Element | null>) {
  const [probe] = useState(createProbe)
  useEffect(() => {
    const element = ref.current
    if (element) return register({ feature, label, element, instance: String(++serial), observe: probe.observe })
  }, [feature, label, ref, probe])
  return probe
}
