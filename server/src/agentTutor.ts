import { z } from 'zod'
import { agentNodes, agentPaths } from '../../shared/ai/agentLesson.js'
import { agentExperiment } from '../../shared/ai/agentState.js'
import { agentRevision } from '../../shared/ai/agentData.js'
import { describeAgent } from '../../shared/ai/agentLab.js'
import type { Knowledge } from '../../shared/ai/contracts.js'
import type { Reading } from './chatReference.js'
import { articleSource } from './knowledge.js'
import { lessonSource } from './lessonSource.js'

export const agentContext = z.strictObject({
  node: z.string().max(40), step: z.int().min(0).max(10), technical: z.boolean(),
  line: z.int().min(1).max(1000).optional(), experiment: agentExperiment,
}).refine(c => c.technical || !c.line)

export async function prepareAgent(article: Knowledge['articles'][number], context: z.output<typeof agentContext>) {
  const { technical, line, experiment } = context
  const node = agentNodes.find(n => n.id === context.node)
  if (!node) return
  const path = agentPaths.find(p => p.nodes.includes(node))
  const step = node.steps[context.step]
  if (!path || !step) return
  const position = {
    path: path.title, node: node.id, title: node.name, technical, experiment,
    location: technical ? step.file + (line ? '#' + line : ' ' + step.label) : node.label,
  }
  const source = technical ? await lessonSource('agent', agentRevision, agentNodes, step, line) : undefined
  if (technical && !source) return
  const other = node.id === 'task' ? node.steps[context.step === 0 ? 1 : 0] : undefined
  const comparison = technical && other ? await lessonSource('agent', agentRevision, agentNodes, other) : undefined
  const facts = { path:path.title, node:node.name, explanation:technical ? node.technical : node.plain,
    tip:node.tip, example:node.example, counter:node.counter, source, comparison }
  const prompt = `这是手写 Agent 分析组件仓库的教程。用自然、简短的中文直接回答。用户选行时先讲 selected 这一行，用当前数字或参数解释后果。只引用提供的代码和行号，区分文件。上一节点只用于明确的追问。当前实验游标和所读节点可能不同。
R1～R10 是历史记录，护栏本地推演固定 R1 响应。配对、慢工具、路由、报告编辑均为独立教学实验。区分模型提出的请求和实际执行次数。R5 超时可回填，R6 用户取消结束循环，R7 用量未知。R8 两次路径不同。R9/R10 报告生成单独计费。编号存在不能证明结论正确。不要声称实时调用工具或访问文件。
${JSON.stringify(facts)}`
  const reading: Reading = { sources: [{ ...articleSource(article), heading: node.name, excerpt: node.technical }],
    comparison: false, continued: true, lesson: { position, prompt, current: JSON.stringify(describeAgent(path.id, experiment)) } }
  return { position, reading, hint: (source?.purpose ?? node.plain) + ' ' + node.tip.answer }
}
