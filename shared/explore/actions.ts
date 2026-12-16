import type { FeatureId } from './features.js'

export type Values = Readonly<Record<string, number | boolean | string>>
export type Action = { type: 'set'; values: Values; compare?: boolean } | { type: 'reset' | 'undo' | 'redo' }
export interface ActionRequest {
  feature: FeatureId
  version: number
  session: string
  revision: number
  action: Action
}
