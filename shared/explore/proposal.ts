import { z } from 'zod'
import { features, type Feature } from './features.js'
import type { ExploreContext } from './context.js'
import { valid } from '../../src/lib/explore/experiment.js'

// The planner has no access to a session id or a target selector.
export const planSchema = z.strictObject({
  type: z.enum(['set', 'reset', 'undo', 'redo']),
  values: z.strictObject({
    radius: z.number().optional(), rotation: z.number().optional(), shift: z.number().optional(),
    direction: z.enum(['toward', 'away']).optional(), guides: z.boolean().optional(),
    first: z.number().optional(), second: z.number().optional(), axis: z.enum(['vertical', 'horizontal']).optional(),
  }).optional(),
  compare: z.boolean().optional(),
})
export type Plan = z.infer<typeof planSchema>
export const proposalSchema = z.strictObject({
  feature: z.string().max(64), version: z.int().positive(), revision: z.int().nonnegative(), plan: planSchema,
})
export type Proposal = z.infer<typeof proposalSchema>

export function propose(context: ExploreContext, raw: unknown): Proposal | undefined {
  const result = planSchema.safeParse(raw)
  if (!result.success) return
  const plan = result.data
  const feature: Feature | undefined = features.find(f => f.id === context.feature && f.version === context.version)
  if (!feature) return
  if (plan.type !== 'set') {
    if (plan.values || plan.compare !== undefined) return
  } else {
    const entries = Object.entries(plan.values ?? {})
    if (!entries.length && plan.compare === undefined) return
    for (const [key, value] of entries) {
      const control = feature.controls.find(c => c.key === key)
      if (!control || !valid(control, value)) return
    }
  }
  return { feature: feature.id, version: feature.version, revision: context.revision, plan }
}
