import { z } from 'zod'

export const chatStepLimit = 3
const path = z.string().regex(/^\/posts\/[\w/-]+$/).max(512)
const count = z.int().nonnegative()
const anchor = z.string().regex(/^[\w-]{0,128}$/)
const chunkId = z.string().regex(/^[a-f0-9]{24}$/)
const passages = z.array(z.strictObject({
  path: z.union([path, z.literal('/inside/')]), anchor, chunkId: chunkId.optional(),
})).max(5)
const catalog = z.strictObject({
  matched: count,
  candidates: z.array(z.strictObject({
    path, work: z.boolean(), titleMatch: z.int().min(0).max(3), named: z.boolean(), exactTerms: count,
    rejected: z.literal('limit').optional(),
  })).max(6),
})
export type CatalogTrace = z.infer<typeof catalog>
// Sent just before finish. A missing event must not be mistaken for zero requests.
export const traceReceipt = z.strictObject({ stage: z.literal('end'), reports: count, models: count, toolEvents: count })
export const ranking = z.strictObject({
  algorithm: z.literal('bm25').optional(), unit: z.enum(['article', 'passage']).optional(), cutoff: count.optional(),
  scanned: count, matched: count, groups: count, required: count,
  candidates: z.array(z.strictObject({
    path, title: count, description: count, heading: count, body: count,
    score: count, related: z.boolean(), section: count, anchor: anchor.optional(), chunkId: chunkId.optional(),
    rejected: z.enum(['cutoff', 'limit']).optional(),
  })).max(9),
})
export type Ranking = z.infer<typeof ranking>

export const supplementReason = z.enum(['complete', 'clarify', 'stop', 'duplicate', 'empty', 'timeout', 'quota', 'cancelled', 'invalid', 'unavailable'])
export type SupplementReason = z.infer<typeof supplementReason>

export const traceSchema = z.discriminatedUnion('stage', [
  z.strictObject({ stage: z.literal('route'), mode: z.enum(['live', 'direct']),
    task: z.enum(['experiment', 'recovery', 'compare', 'decision', 'clarify', 'supplement']).optional() }),
  z.strictObject({ stage: z.literal('fallback'), reason: z.enum(['offline', 'quota', 'timeout', 'provider']) }),
  z.strictObject({ stage: z.literal('evidence'), count, passages: passages.optional() }),
  z.strictObject({
    stage: z.literal('search'), method: z.enum(['search', 'reference', 'list', 'tool']),
    paths: z.array(path).max(5), ranking: ranking.optional(), viaTool: z.literal(true).optional(),
    version: z.string().regex(/^[\w-]{1,128}$/).optional(),
    selection: z.enum(['lead', 'pair']).optional(),
    passages: passages.optional(), catalog: catalog.optional(),
    basis: z.enum(['featured', 'alias', 'choices', 'reading']).optional(),
    duration: z.int().nonnegative(),
  }),
  z.strictObject({ stage: z.literal('supplement'), reason: supplementReason,
    remainingReads: count.max(1), remainingMs: count.max(5000), target: z.string().max(100) }),
  z.strictObject({ stage: z.literal('model'), questions: count.optional(), sources: count.optional(), passages: passages.optional() }),
])
export type TraceEvent = z.infer<typeof traceSchema>
export type ReportTrace = (event: TraceEvent) => void
