import { skillsPath } from './pageRoutes'

export type SkillView = 'list' | 'graph' | 'quick'

export function skillPath(id?: string, view?: SkillView, expanded = false) {
  const params = new URLSearchParams()
  if (id) params.set('skill', id)
  if (view) params.set('view', view)
  if (expanded) params.set('branch', 'all')
  return skillsPath + (params.size ? '?' + params.toString() : '')
}

// Never accept a destination URL from navigation state.
export function skillOrigin(state: unknown) {
  if (!state || typeof state !== 'object' || !('fromSkill' in state)) return
  const origin = state.fromSkill
  if (!origin || typeof origin !== 'object' || !('id' in origin) || !('view' in origin)) return
  const { id, view } = origin
  if (typeof id !== 'string' || !/^[a-z][a-z0-9-]{0,63}$/.test(id)) return
  if (view !== 'list' && view !== 'quick' && view !== 'graph') return
  const expanded = 'expanded' in origin && origin.expanded === true
  return { fromSkill: { id, view, expanded }, path: skillPath(id, view, expanded) }
}
