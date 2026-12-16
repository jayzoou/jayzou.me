import { createContext } from 'react'

export type ExploreRequest = { trigger: HTMLElement; intent?: 'trace' }
export const ExploreEntry = createContext<(trigger: HTMLElement, intent?: 'trace') => void>(() => {})
