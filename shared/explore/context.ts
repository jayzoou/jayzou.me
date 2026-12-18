import { z } from 'zod'
import { features, type Feature } from './features.js'
import { valid } from '../../src/lib/explore/experiment.js'

const values = z.record(z.string().max(32), z.union([z.number(), z.boolean(), z.string().max(32)]))
export const exploreSchema = z.strictObject({
  feature: z.string().max(64), version: z.int().positive(), revision: z.int().nonnegative(),
  operation: z.enum(['initial', 'set', 'reset', 'undo', 'redo']),
  target: z.enum(['页头小猫', '首页技能预览', '助手页技能预览', '技能图谱画布', '独立实验']),
  mode: z.enum(['观察', '实验', '源码']),
  previous: values, values, compare: z.boolean(),
  spot: z.strictObject({ x: z.number().min(-146).max(146), y: z.number().min(-74).max(74) }).optional(),
}).refine(input => {
  const feature: Feature | undefined = features.find(f => f.id === input.feature && f.version === input.version)
  if (!feature) return false
  const cat = feature.id === 'interactive-cat'
  if (cat !== !!input.spot || (input.target !== '独立实验' && cat !== (input.target === '页头小猫'))) return false
  if ((input.operation === 'initial') !== (input.revision === 0)) return false
  return [input.previous, input.values].every(record =>
    Object.keys(record).length === feature.controls.length &&
    feature.controls.every(c => valid(c, record[c.key]))) &&
    feature.controls.every(c => (input.revision || input.previous[c.key] === c.initial) &&
      (input.revision && input.operation !== 'reset' || input.values[c.key] === c.initial))
})
export type ExploreContext = z.infer<typeof exploreSchema>
