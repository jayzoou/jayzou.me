import type { Episode } from '../english/grammar-theater/Theater'

const steps = [
  { id: 'intro', actions: ['continue'] },
  { id: 'initial', actions: ['continue'] },
  { id: 'challenge', actions: ['continue'] },
  { id: 'idea', actions: ['continue'] },
  { id: 'compare', actions: ['continue'] },
  { id: 'practice', actions: ['apply', 'show'] },
  { id: 'scenarios', actions: ['continue'] },
  { id: 'complete', actions: [] },
] satisfies Episode['steps']

export const strategy: Episode = { storageKey: 'design-patterns:strategy:v3', steps }
export const proxy: Episode = { storageKey: 'design-patterns:proxy:v3', steps }
export const factory: Episode = { storageKey: 'design-patterns:factory:v3', steps }
export const singleton: Episode = { storageKey: 'design-patterns:singleton:v3', steps }
export const observer: Episode = { storageKey: 'design-patterns:observer:v3', steps }
export const decorator: Episode = { storageKey: 'design-patterns:decorator:v3', steps }
export const adapter: Episode = { storageKey: 'design-patterns:adapter:v3', steps }
export const iterator: Episode = { storageKey: 'design-patterns:iterator:v3', steps }