import { createContext } from 'react'

export const sharePrefix = '#explore='
export type ExploreRequest = { trigger?: HTMLElement; link?: { hash: string; path: string; key: string }; intent?: 'trace' | 'article' }
export const ExploreEntry = createContext<(trigger: HTMLElement, intent?: ExploreRequest['intent']) => void>(() => {})
