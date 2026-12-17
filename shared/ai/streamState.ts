import { z } from 'zod'

export const streamExperiment = z.strictObject({
  tick: z.int().min(0).max(512),
  split: z.enum(['demo', 'byte', 'json', 'all']),
  incremental: z.boolean(),
  end: z.enum(['pending', 'stop', 'broken']),
  phase: z.int().min(0).max(3),
  turn: z.int().min(1).max(4),
  limit: z.int().min(0).max(10),
  budget: z.int().min(96).max(49152),
  session: z.enum(['A', 'B']),
  rollback: z.boolean(),
  latency: z.int().min(0).max(600),
  buffered: z.boolean(),
  paint: z.int().min(1).max(300),
})
export type StreamExperiment = z.infer<typeof streamExperiment>
export const defaults: StreamExperiment = {
  tick: 11, split: 'demo', incremental: true, end: 'pending', phase: 0,
  turn: 4, limit: 10, session: 'A', rollback: false, budget: 49152,
  latency: 60, buffered: false, paint: 16,
}
