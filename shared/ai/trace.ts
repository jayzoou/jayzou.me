import { z } from 'zod'

export const chatStepLimit = 3
const path = z.string().regex(/^\/posts\/[\w/-]+$/).max(512)
const count = z.int().nonnegative()
export const ranking = z.strictObject({
  algorithm: z.literal('bm25').optional(), cutoff: count.optional(),
  scanned: count, matched: count, groups: count, required: count,
  candidates: z.array(z.strictObject({
    path, title: count, description: count, heading: count, body: count,
    score: count, related: z.boolean(), section: count,
  })).max(9),
})
export type Ranking = z.infer<typeof ranking>

export const traceSchema = z.discriminatedUnion('stage', [
  z.strictObject({ stage: z.literal('route'), mode: z.enum(['live', 'direct']) }),
  z.strictObject({ stage: z.literal('fallback'), reason: z.enum(['offline', 'quota', 'timeout', 'provider']) }),
  z.strictObject({ stage: z.literal('evidence'), count }),
  z.strictObject({
    stage: z.literal('search'), method: z.enum(['search', 'reference', 'list', 'tool']),
    paths: z.array(path).max(5), ranking: ranking.optional(), viaTool: z.literal(true).optional(),
    duration: z.int().nonnegative(),
  }),
  z.strictObject({ stage: z.literal('model'), questions: count.optional(), sources: count.optional() }),
])
export type TraceEvent = z.infer<typeof traceSchema>
export type ReportTrace = (event: TraceEvent) => void
