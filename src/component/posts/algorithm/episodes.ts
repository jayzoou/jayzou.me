import type { Episode } from '../english/grammar-theater/Theater'

const steps = [
  { id: 'initial', actions: ['continue'] },
  { id: 'challenge', actions: ['continue'] },
  { id: 'idea', actions: ['continue'] },
  { id: 'compare', actions: ['continue'] },
  { id: 'practice', actions: ['apply', 'show'] },
  { id: 'complete', actions: [] },
] satisfies Episode['steps']

export const algorithmAnalysis: Episode = { steps, storageKey: 'algorithm:analysis:v1' }
export const mapSet: Episode = { steps, storageKey: 'algorithm:map-set:v1' }
export const binarySearch: Episode = { steps, storageKey: 'algorithm:binary-search:v1' }
