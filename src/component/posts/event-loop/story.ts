import { createContext } from 'react'

export const storySteps = [
  { id: 'opening', actions: ['search'] },
  { id: 'cause', actions: ['dom', 'paint'] },
  { id: 'cause-result', actions: ['continue'] },
  { id: 'predict', actions: ['B', 'C'] },
  { id: 'predict-result', actions: ['continue'] },
  { id: 'model', actions: ['continue'] },
  { id: 'replay', actions: ['continue'] },
  { id: 'nested', actions: ['D', 'F'] },
  { id: 'nested-result', actions: ['continue'] },
  { id: 'rendering', actions: ['continuous', 'chunked'] },
  { id: 'render-result', actions: ['continue'] },
  { id: 'transfer', actions: ['wait', 'resume'] },
  { id: 'complete', actions: [] },
] as const

export type StoryBeat = (typeof storySteps)[number]['id']

export function beatIndex(beat: StoryBeat) {
  return storySteps.findIndex(step => step.id === beat)
}

export function storyChoice(trail: readonly string[], beat: StoryBeat) {
  return trail[beatIndex(beat)]
}

export function readTrail(value: unknown) {
  const trail: string[] = []
  if (!Array.isArray(value)) return trail
  for (const [index, step] of storySteps.entries()) {
    const action: unknown = value[index]
    if (typeof action !== 'string' || !step.actions.some(option => option === action)) break
    trail.push(action)
  }
  return trail
}

export const storyContext = createContext<{
  trail: readonly string[]
  revealing?: StoryBeat
  advance: (beat: StoryBeat, action: string) => void
}>({ trail: [], advance: () => {} })

export const sceneContext = createContext({ unlocked: true, visible: true })
