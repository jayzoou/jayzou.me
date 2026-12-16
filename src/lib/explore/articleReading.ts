import type { Heading } from '../../component/articleHeadingsContext'

type Reading = { path: string; headings: Heading[]; activeId: string }
let current: Reading | undefined
const listeners = new Set<() => void>()

// Share the existing TOC's filtered headings and scroll position. No second DOM observer.
export const articleReading = {
  snapshot: () => current,
  subscribe(fn: () => void) {
    listeners.add(fn)
    return () => { listeners.delete(fn) }
  },
  publish(value?: Reading) {
    current = value
    listeners.forEach(fn => fn())
  },
}
