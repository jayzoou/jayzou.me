import { z } from 'zod'
import { features, type FeatureId } from './features.js'
import type { Values } from './actions.js'
import { valid } from '../../src/lib/explore/experiment.js'

type Lesson = { title: string; prompt: string; takeaway: string; seconds: number } & (
  { feature: FeatureId; patch: Values } | { topic: string; heading: string; anchor?: string }
)

// The model selects IDs only. Destinations and actions are owned by the site.
export const lessons = {
  eyes: {
    title: '只让眼睛动', seconds: 45, feature: 'interactive-cat', patch: { rotation: 0 },
    prompt: '同一个光点下，把转头幅度降到零，瞳孔还会追着它吗？',
    takeaway: '眼睛和头部各自计算位移，所以关掉转头不会锁住瞳孔。',
  },
  reverse: {
    title: '把视线反过来', seconds: 45, feature: 'interactive-cat', patch: { direction: 'away' },
    prompt: '保留之前的设置，只把注视方向反过来，比较两只猫的眼神。',
    takeaway: '目标点绕中心翻到另一侧，两个瞳孔仍受各自活动半径限制。',
  },
  curve: {
    title: '改变连线方向', seconds: 75, feature: 'skill-connections', patch: { axis: 'horizontal' },
    prompt: '看技能图谱的节点。保持端点不变，把曲线出发方向改成横向。',
    takeaway: '控制点决定切线方向，移动它们无需移动节点。',
  },
  bend: {
    title: '拉长起点切线', seconds: 45, feature: 'skill-connections', patch: { first: 85 },
    prompt: '让起点控制距离从一半增加到 85%，观察哪一侧的弯曲变化最大。',
    takeaway: '起点控制点沿出发轴移动，曲线会更久地保持出发方向。',
  },
  stream: {
    title: '回答为什么能逐字出现', seconds: 90, topic: 'sse', heading: '拼出事件 · SSE 组帧', anchor: 'heading-2',
    prompt: '在「回答怎么出现」里单步回放。留意一段数据到达后，页面如何把它追加到同一条回复。',
    takeaway: '流式输出把接收片段和完成回答分开处理。',
  },
  retrieval: {
    title: '助手怎样找到文章', seconds: 90, topic: 'rag', heading: '混合检索', anchor: 'heading-4',
    prompt: '在混合检索实验中只保留前三条，看看正确段落在哪一步进入前三。',
    takeaway: '关键词检索与向量检索可以互补，再用排名融合合并候选。',
  },
  guard: {
    title: '谁来叫停 Agent', seconds: 90, topic: 'agent-mcp', heading: '护栏三件套', anchor: 'agent-steps',
    prompt: '把模型上限从 2 步改成 3 步，观察那四个读文件请求有没有执行。',
    takeaway: '模型提出下一步，执行器检查权限、预算和重复动作。',
  },
} as const satisfies Record<string, Lesson>

export const lessonIds = z.enum(['eyes', 'reverse', 'curve', 'bend', 'stream', 'retrieval', 'guard'])
export type LessonId = z.infer<typeof lessonIds>
export const limits = { steps: 5, actions: 8, elapsed: 15 * 60_000, history: 8 }
export function enabled(id: LessonId) {
  const item: Lesson = lessons[id]
  if (!('feature' in item)) return true
  const feature = features.find(f => f.id === item.feature)
  return !!feature && Object.entries(item.patch).every(([key, value]) => {
    const control = feature.controls.find(c => c.key === key)
    return control && valid(control, value)
  })
}
export const itinerary = z.array(lessonIds).min(1).max(limits.steps)
  .refine(ids => new Set(ids).size === ids.length && ids.every(enabled))
export const guidePlan = z.strictObject({ steps: itinerary })
export const guideResponse = guidePlan.extend({ source: z.enum(['model', 'fallback']) })
export const guideRequest = z.strictObject({ goal: z.string().trim().min(1).max(300) })
export const guidePresets = {
  '交互实验': '小猫和技能图谱的交互实验',
  'AI 工程': '我熟悉前端，想重点看 AI 工程',
} as const
export const guidePath = '/api/explore/guide'

export function localRoute(goal: string): LessonId[] {
  const ai = /AI|智能|助手|工程|大模型|后端/i.test(goal)
  const defaults: LessonId[] = ai ? ['stream', 'retrieval', 'guard'] : ['eyes', 'reverse', 'curve', 'bend']
  const matched: LessonId[] = []
  const terms: [RegExp, LessonId[]][] = [
    [/小猫|眼睛|转头/, ['eyes', 'reverse']], [/图谱|曲线|贝塞尔/, ['curve', 'bend']],
    [/流式|SSE/i, ['stream']], [/知识|检索|RAG/i, ['retrieval']], [/Agent|MCP|护栏/i, ['guard']],
  ]
  for (const [pattern, ids] of terms.sort(([a], [b]) => goal.search(a) - goal.search(b))) {
    if (pattern.test(goal)) matched.push(...ids)
  }
  const minutes = goal.match(/(\d+|[一二三四五六七八九十])\s*分钟/)?.[1]
  const duration = minutes ? Number(minutes) || '零一二三四五六七八九十'.indexOf(minutes) : 0
  let remaining = duration ? duration * 60 : Infinity
  const route: LessonId[] = []
  for (const id of matched.length ? matched : defaults) {
    if (route.length === limits.steps) break
    if (!enabled(id) || (route.length && lessons[id].seconds > remaining)) continue
    route.push(id)
    remaining -= lessons[id].seconds
  }
  return itinerary.parse(route)
}
