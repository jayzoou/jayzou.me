export const deskCatPath = '/api/desk-cat/interact'
export const catActions = ['pet', 'feed'] as const
export type CatAction = typeof catActions[number]
export const visitorPattern = /^[0-9a-f]{32}$/

export interface CatResult {
  action: CatAction
  count: number
  firstTime: boolean
}

export function isCatResult(value: unknown, action: CatAction): value is CatResult {
  return !!value && typeof value === 'object' && 'action' in value && value.action === action
    && 'count' in value && typeof value.count === 'number' && Number.isSafeInteger(value.count) && value.count > 0
    && 'firstTime' in value && typeof value.firstTime === 'boolean'
}
