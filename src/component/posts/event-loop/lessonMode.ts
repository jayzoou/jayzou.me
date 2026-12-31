import { createContext } from 'react'

export const lessonMode = createContext<'interactive' | 'read'>('interactive')

// Series pagination is outside the MDX tree. Share the current page's switch,
// not a browser preference that would also affect unrelated articles.
export const seriesMode = createContext<[boolean, (interactive: boolean) => void] | null>(null)

export function switchReadingMode(value: boolean, setEnabled: (value: boolean) => void) {
  const url = new URL(window.location.href)
  if (value) url.searchParams.delete('mode')
  else url.searchParams.set('mode', 'read')
  window.history.replaceState(window.history.state, '', url)
  setEnabled(value)
}
