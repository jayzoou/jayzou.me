import { siteResult } from '../../../shared/ai/siteTool'
import type { UIMessageChunk } from 'ai'
import { artifactSchema, recommendationsSchema, resumeResultSchema, type PortfolioTools } from '../../../shared/ai/contracts'

const outputs = {
  exploreSite: siteResult,
  recommendArticles: recommendationsSchema,
  showResumeSection: resumeResultSchema,
  openInteractiveDemo: artifactSchema,
} satisfies Record<keyof PortfolioTools, unknown>
export type ToolName = keyof typeof outputs
function known(name: string): name is ToolName {
  return Object.prototype.hasOwnProperty.call(outputs, name)
}

export interface ToolEvent {
  stage: 'tool'
  name: ToolName | 'unknown'
  number: number
  step: number
  phase: 'start' | 'input' | 'invalid' | 'failed' | 'denied' | 'result' | 'mismatch'
  simulated?: boolean
  articles?: number
}

// Correlate SDK events inside one receiver. Never copy opaque IDs or payloads to the trace.
export function toolTracker() {
  const pending = new Map<string, ToolEvent>()
  let calls = 0
  let step = 0
  return (chunk: UIMessageChunk): ToolEvent | undefined => {
    if (chunk.type === 'start-step') step++
    if (!('toolCallId' in chunk)) return
    const id = chunk.toolCallId
    let call = pending.get(id)
    if (chunk.type === 'tool-input-start' || chunk.type === 'tool-input-available' || chunk.type === 'tool-input-error') {
      if (!call) {
        if (calls >= 8) return
        call = { stage: 'tool', name: known(chunk.toolName) ? chunk.toolName : 'unknown',
          number: ++calls, step, phase: 'start' }
        pending.set(id, call)
      }
      if (chunk.type === 'tool-input-start') return call
      if (chunk.type === 'tool-input-error') {
        pending.delete(id)
        return { ...call, phase: 'invalid' }
      }
      return { ...call, phase: 'input' }
    }
    if (!call) return
    if (chunk.type === 'tool-output-error' || chunk.type === 'tool-output-denied') {
      pending.delete(id)
      return { ...call, phase: chunk.type === 'tool-output-error' ? 'failed' : 'denied' }
    }
    if (chunk.type !== 'tool-output-available' || chunk.preliminary) return
    pending.delete(id)
    const result = call.name !== 'unknown' && outputs[call.name].safeParse(chunk.output)
    if (!result || !result.success) return { ...call, phase: 'mismatch' }
    return { ...call, phase: 'result', simulated: 'simulated' in result.data && result.data.simulated,
      articles: 'articles' in result.data ? result.data.articles.length : undefined }
  }
}
