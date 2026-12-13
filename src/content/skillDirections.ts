export const skillDirections = [
  { id: 'frontend', label: '前端' },
  { id: 'backend', label: '后端' },
  { id: 'ai', label: 'AI' },
  { id: 'algorithm', label: '算法' },
] as const

export type SkillDirection = typeof skillDirections[number]
