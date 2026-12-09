import { generateText } from 'ai'
import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import { z } from 'zod'

export const TOOL_TIMEOUT_MS = 5_000

export function bailianModel() {
  const provider = createOpenAICompatible({
    name: 'bailian',
    baseURL: process.env.BAILIAN_BASE_URL,
    apiKey: process.env.BAILIAN_API_KEY,
  })
  return provider(process.env.BAILIAN_MODEL)
}

// 手写循环：单步 generateText，不配 execute/stopWhen；停止条件全部由程序强制。
export async function runAgent(task, {
  callModel, dispatchTool, signal,
  maxSteps = 10, tokenBudget = 8_000, toolTimeoutMs = TOOL_TIMEOUT_MS,
  trim = null, evidenceStore = null,
}) {
  const messages = [{ role: 'user', content: task }]
  const evidence = []
  const trace = []
  let steps = 0
  let toolCalls = 0
  let totalTokens = 0
  let promptTokens = 0

  const done = (status, text = null) => ({ status, text, steps, toolCalls, totalTokens, promptTokens, evidence, trace })

  try {
    while (true) {
      if (signal.aborted) return done('cancelled')
      if (totalTokens >= tokenBudget) { trace.push({ step: steps, event: 'guardrail', code: 'token_budget' }); return done('token_budget') }
      if (steps >= maxSteps) { trace.push({ step: steps, event: 'guardrail', code: 'max_steps' }); return done('max_steps') }

      steps++
      const trimmed = trim ? trim(messages, evidenceStore) : null
      const turn = await callModel({ messages: trimmed?.messages ?? messages, instructions: trimmed?.instructions, signal })
      if (signal.aborted) return done('cancelled')
      trace.push({ step: steps, event: 'model', text: turn.text?.slice(0, 120) ?? null, toolCalls: turn.toolCalls.map(c => c.toolName), usage: turn.usage ?? null })

      if (!Number.isFinite(turn.usage?.totalTokens)) {
        trace.push({ step: steps, event: 'guardrail', code: 'usage_unavailable' })
        return done('usage_unavailable')
      }
      totalTokens += turn.usage.totalTokens
      promptTokens += turn.usage.inputTokens ?? 0

      if (turn.toolCalls.length === 0) {
        return turn.text?.trim() ? done('completed', turn.text) : done('no_valid_answer')
      }
      // 已达下一轮停止线：不启动无法回交给模型的新工具。
      if (totalTokens >= tokenBudget) { trace.push({ step: steps, event: 'guardrail', code: 'token_budget' }); return done('token_budget') }
      if (steps >= maxSteps) { trace.push({ step: steps, event: 'guardrail', code: 'max_steps' }); return done('max_steps') }

      messages.push(...turn.assistantMessages)
      const results = []
      for (const call of turn.toolCalls) {
        if (signal.aborted) return done('cancelled')
        toolCalls++
        const toolSignal = AbortSignal.any([signal, AbortSignal.timeout(toolTimeoutMs)])
        const result = await dispatchTool(call, { signal: toolSignal })
        trace.push({ step: steps, event: 'tool', tool: call.toolName, input: call.input, ok: result.ok, code: result.code ?? null })
        results.push({ call, result })
        if (result.ok) {
          const record = { id: `E-${evidence.length + 1}`, tool: call.toolName, input: call.input, data: result.data }
          evidence.push(record)
          evidenceStore?.push(record)
        }
      }
      // 调用与结果按 toolCallId 一一对应，追加一次。
      for (const { call, result } of results) {
        messages.push({
          role: 'tool',
          content: [{ type: 'tool-result', toolCallId: call.toolCallId, toolName: call.toolName, output: { type: 'json', value: result } }],
        })
      }
    }
  } catch (error) {
    if (signal.aborted) return done('cancelled')
    trace.push({ step: steps, event: 'error', kind: error instanceof Error ? error.name : 'UnknownError' })
    return done('run_error')
  }
}

export function realCallModel(model, toolSchemas) {
  return async ({ messages, instructions, signal }) => {
    const result = await generateText({
      model,
      messages,
      instructions,
      tools: toolSchemas,
      maxOutputTokens: 600,
      maxRetries: 0,
      abortSignal: signal,
    })
    return {
      text: result.text,
      toolCalls: result.toolCalls.map(c => ({ toolCallId: c.toolCallId, toolName: c.toolName, input: c.input })),
      assistantMessages: result.response.messages,
      usage: result.usage,
    }
  }
}

// 假模型：按剧本返回 turn，验证程序控制流；与真实模型恢复测试互不替代。
export function fakeCallModel(script) {
  let index = 0
  return async () => {
    const turn = script[Math.min(index, script.length - 1)]
    index++
    const toolCalls = turn.tools ?? []
    return {
      text: turn.text ?? null,
      toolCalls,
      assistantMessages: toolCalls.length
        ? [{ role: 'assistant', content: toolCalls.map(c => ({ type: 'tool-call', toolCallId: c.toolCallId, toolName: c.toolName, input: c.input ?? {} })) }]
        : [{ role: 'assistant', content: turn.text ?? '' }],
      usage: turn.usage === undefined ? { inputTokens: 100, outputTokens: 20, totalTokens: 120 } : turn.usage,
    }
  }
}

export const reportSchema = z.object({
  findings: z.array(z.object({
    claim: z.string(),
    evidenceIds: z.array(z.string()),
  })),
  limitations: z.array(z.string()),
})

// 引用硬校验：证据必须属于本次运行；缺口必须显式声明；截断必须被承认。
export function validateReport(report, evidence) {
  const ids = new Set(evidence.map(e => e.id))
  const problems = []
  for (const finding of report.findings) {
    if (!finding.evidenceIds.length) problems.push(`finding without evidence: ${finding.claim}`)
    for (const id of finding.evidenceIds) if (!ids.has(id)) problems.push(`unknown evidence id: ${id}`)
  }
  const truncated = evidence.some(e => e.data?.truncated === true)
  if (truncated && !report.limitations.some(l => /截断|truncat|上限|部分/.test(l))) problems.push('truncation not acknowledged')
  const errored = evidence.length === 0
  if (errored && report.findings.length) problems.push('findings without any successful evidence')
  return problems
}