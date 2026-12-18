import { useSyncExternalStore } from 'react'

const subscribe = () => () => {}

// The static page has no query or history state. SPA navigation can read both immediately.
export function useHydrated() {
  return useSyncExternalStore(subscribe, () => true, () => false)
}
