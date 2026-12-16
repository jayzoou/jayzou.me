import type { SiteTarget } from '../../../shared/explore/site.js'
import { createContext } from 'react'

export const sharePrefix = '#explore='
export type Destination =
  | { kind: 'guide'; goal: string }
  | { kind: 'list' }
  | { kind: 'observe'; target: Extract<SiteTarget, { kind: 'feature' | 'trace' }> }
  | Exclude<SiteTarget, { kind: 'knowledge' }>

export const ExploreActive = createContext(false)
export type ExploreRequest = { destination?: Destination; sequence?: number; trigger?: HTMLElement; link?: { hash: string; path: string; key: string }; intent?: 'trace' | 'article' }
export const ExploreEntry = createContext<(trigger: HTMLElement, intent?: ExploreRequest['intent'], destination?: Destination) => void>(() => {})
