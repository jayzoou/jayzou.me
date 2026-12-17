import { z } from 'zod'

export const protocols = ['手写 SSE', '直接接 useChat', 'SDK 转换'] as const
export const failures = ['正常', '参数错误', '上游 401', '断流', '主动停止', '重做失败'] as const
export const levels = ['missing', 'partial', 'clear'] as const
export const outputCases = ['完整输出', '缺少字段', '非法等级', '输出截断', '网络异常', '超时', '用户取消'] as const
export const finishes = ['正常保存', '提交前停止', '提交失败', '回执丢失', 'A 先提交', 'B 先提交'] as const
export const topics = ['react','performance','engineering'] as const
export const difficulties = ['easy','medium','hard','expert'] as const
const number = (max: number) => z.int().min(0).max(max)
export const sdkExperiment = z.strictObject({
  protocol: z.enum(protocols), failure: z.enum(failures), frame: number(5),
  topic: z.enum(topics), difficulty: z.enum(difficulties), count: number(10).min(1), phase: number(3),
  levels: z.array(z.enum(levels)).length(4), output: z.enum(outputCases), retried: z.boolean(),
  stage: number(3), historyIndex: number(3), finish: z.enum(finishes), lock: z.boolean(), refreshed: z.boolean(),
  load: number(10), generation: number(90), save: number(15), duration: number(120).min(1),
})
export type SdkExperiment = z.output<typeof sdkExperiment>
export const sdkDefaults: SdkExperiment = {
  protocol: 'SDK 转换', failure: '正常', frame: 3,
  topic: 'react', difficulty: 'medium', count: 1, phase: 3,
  levels: ['clear','partial','partial','missing'], output: '完整输出', retried: false,
  stage: 3, historyIndex: 1, finish: '正常保存', lock: true, refreshed: false,
  load: 2, generation: 28, save: 3, duration: 90,
}

export function scenarioLabel(e: SdkExperiment, path: string) {
  switch (path) {
    case '消息怎么到达': return [e.protocol, e.failure, '第 ' + (e.frame + 1) + ' 帧'].join(' · ')
    case '工具怎么出题': return e.topic + ' / ' + e.difficulty + ' × ' + e.count + ' · 步骤 ' + (e.phase + 1)
    case '答案怎么评分': return e.output + ' · ' + e.levels.join('/') + (e.retried ? ' · 已纠正' : '')
    default: return e.finish + ' · 阶段 ' + (e.stage+1) + (e.lock ? '' : ' · 无锁') + (e.refreshed ? ' · 已刷新' : '')
  }
}
