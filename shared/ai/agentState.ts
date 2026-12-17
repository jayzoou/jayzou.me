import { z } from 'zod'

const index = (max: number) => z.int().min(0).max(max)
export const agentExperiment = z.strictObject({
  run: z.int().min(1).max(10), event: index(100), mode: index(2), pair: index(3),
  guard: index(7).refine(i => i !== 1), at: index(100), max: z.int().min(1).max(10),
  budget: z.int().min(1).max(20000), timeout: z.int().min(1).max(5000), cancel: z.boolean(),
  tool: index(3), visible: index(15), allowed: index(15), fixture: index(4), hop: index(5),
  report: z.union([z.literal(9),z.literal(10)]), edit: index(4), trim: index(3), finding: index(4),
})
export type AgentExperiment = z.infer<typeof agentExperiment>
export const agentDefaults: AgentExperiment = {
  run:1, event:8, mode:2, pair:0, guard:0, at:100, max:2, budget:8000, timeout:300, cancel:false,
  tool:1, visible:15, allowed:15, fixture:0, hop:5, report:9, edit:0, trim:0, finding:0,
}
export function agentLabel(e: AgentExperiment, path: string) {
  switch (path) {
    case '循环怎么跑': return 'R'+e.run+' · 事件 '+(e.event+1)
    case '什么时候停': return e.guard ? 'R'+e.guard : '模拟 · '+e.max+' 步 / '+e.budget+' token'
    case '工具从哪来': return '工具 '+(e.tool+1)+' · 环节 '+(e.hop+1)
    default: return 'R'+e.report+' · 结论 '+(e.finding+1)
  }
}
