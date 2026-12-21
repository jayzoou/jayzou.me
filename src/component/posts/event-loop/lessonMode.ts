import { createContext } from 'react'

export const lessonMode = createContext<'interactive' | 'read'>('interactive')

// Series pagination is outside the MDX tree. Share the current page's switch,
// not a browser preference that would also affect unrelated articles.
export const seriesMode = createContext<[boolean, (interactive: boolean) => void] | null>(null)
