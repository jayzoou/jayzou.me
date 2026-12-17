import type { Episode } from '../theater/Theater'

const steps = [
  { id: 'initial', actions: ['continue'] },
  { id: 'challenge', actions: ['continue'] },
  { id: 'idea', actions: ['continue'] },
  { id: 'compare', actions: ['continue'] },
  { id: 'practice', actions: ['apply', 'show'] },
  { id: 'complete', actions: [] },
] satisfies Episode['steps']

export const treeWalk: Episode = { steps, storageKey: 'algorithm:tree-walk:v1' }
