import { studySchema } from '../../../shared/ai/study'
import { siteInput, siteResult } from '../../../shared/ai/siteTool'
import type { ChatTrace } from './chatTrace'
import { DefaultChatTransport, generateId, type UIMessageChunk } from 'ai'
import { z } from 'zod'
import { recoveryCard, recoveryChoice, compareCard, compareEdit, decisionRef, decisionCard, verificationSchema, contractVersion, eventLoopHelpSchema, insightSchema, recommendationsSchema, resumeResultSchema, sectionSchema, sourceReference, sourceReferenceSchema, sourceSchema } from '../../../shared/ai/contracts'
import type { PortfolioMessage, ExploreMessage } from '../../../shared/ai/contracts'
import type { ChatIssue } from './chatSession'
import { apiUrl } from '../apiUrl'

export { apiUrl }
export const messageSchemas = {
  metadataSchema: z.object({ contractVersion: z.string(), recovery: recoveryCard.optional(), redirectGoal: recoveryChoice.optional(), comparison: compareCard.optional(), reselect: compareEdit.optional(), decision: decisionCard.optional(), correction: decisionRef.optional(), verification: verificationSchema.optional(), direct: z.boolean().optional(), localStudy: z.boolean().optional(), study: studySchema.optional(), references: z.array(sourceReferenceSchema).max(5).optional(), continued: z.boolean().optional(), reference: sourceReferenceSchema.optional(), newTopic: z.boolean().optional() }).optional(),
  dataSchemas: { reading: z.array(sourceSchema).max(5), insight: insightSchema, eventLoopHelp: eventLoopHelpSchema, progress: z.object({ label: z.string() }) },
  tools: {
    exploreSite: { inputSchema: siteInput, outputSchema: siteResult },
    showResumeSection: { inputSchema: z.object({ section: sectionSchema }), outputSchema: resumeResultSchema },
    recommendArticles: { inputSchema: z.object({ query: z.string() }), outputSchema: recommendationsSchema },
  },
}

export class ChatRequestError extends Error {
  constructor(readonly issue: ChatIssue) { super(issue.kind) }
}

export function aiRequestOptions(initial?: HeadersInit) {
  const headers = new Headers(initial)
  headers.set('Content-Type', 'application/json')
  headers.set('Idempotency-Key', generateId())
  return { headers, credentials: 'include' as const }
}

async function chatFetch(input: RequestInfo | URL, init?: RequestInit) {
  let response: Response
  try { response = await fetch(input, { ...init, ...aiRequestOptions(init?.headers) }) } catch (error) {
    if (init?.signal?.aborted) throw error
    throw new ChatRequestError({ kind: navigator.onLine ? 'interrupted' : 'offline' })
  }
  if (response.ok) return response
  if (response.status === 429) {
    const header = response.headers.get('Retry-After')
    const date = header && /^\d+$/.test(header) ? Date.now() + Number(header) * 1000 : Date.parse(header ?? '')
    throw new ChatRequestError({ kind: 'limited', retryAt: Number.isFinite(date) && date > Date.now() ? date : undefined })
  }
  if (response.status === 408 || response.status === 504) throw new ChatRequestError({ kind: 'timeout' })
  throw new ChatRequestError({ kind: response.status >= 500 ? 'unavailable' : 'request' })
}

class PortfolioChatTransport<T extends PortfolioMessage | ExploreMessage> extends DefaultChatTransport<T> {
  readonly observers = new WeakMap<ReadableStream<Uint8Array>, ReturnType<ChatTrace['receiver']>>()
  protected override processResponseStream(stream: ReadableStream<Uint8Array>): ReadableStream<UIMessageChunk> {
    const observer = this.observers.get(stream)
    let finished = false
    const body = observer ? stream.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
      transform(bytes, controller) {
        observer.read(bytes.byteLength)
        controller.enqueue(bytes)
      },
    })) : stream
    return super.processResponseStream(body).pipeThrough(new TransformStream<UIMessageChunk, UIMessageChunk>({
      transform(chunk, controller) {
        observer?.chunk(chunk)
        if (chunk.type === 'data-chatTrace') return
        if (chunk.type === 'error') {
          const kind = /超时|timeout/i.test(chunk.errorText) ? 'timeout'
            : /暂时不可用/.test(chunk.errorText) ? 'unavailable' : 'interrupted'
          throw new ChatRequestError({ kind })
        }
        if (chunk.type === 'abort') throw new ChatRequestError({ kind: 'interrupted' })
        if (chunk.type === 'finish') finished = true
        controller.enqueue(chunk)
      },
      flush() {
        if (!finished) throw new ChatRequestError({ kind: 'interrupted' })
      },
    }))
  }
}

export function messageArticles(message: PortfolioMessage | ExploreMessage) {
  for (const part of message.parts.slice().reverse()) {
    if (part.type !== 'tool-recommendArticles' || part.state !== 'output-available') continue
    const parsed = recommendationsSchema.safeParse(part.output)
    if (parsed.success) return parsed.data.articles
  }
}

function messageReferences(message: PortfolioMessage | ExploreMessage) {
  return message.metadata?.references ?? messageArticles(message)?.map(sourceReference)
}

// For conversations whose prior turns are reconstructed by the API.
export function createSingleTurnTransport(path: string) {
  return new PortfolioChatTransport<PortfolioMessage>({
    api: apiUrl(path), fetch: chatFetch,
    prepareSendMessagesRequest: ({ id, messages, body }) => ({
      body: { ...body, contractVersion, id, messages: messages.slice(-1).map(({ id, role, parts }) => ({ id, role, parts })) },
    }),
  })
}

export function createChatTransport<T extends PortfolioMessage | ExploreMessage = PortfolioMessage>(api = '/api/chat', body: Record<string, string> = {}, trace?: ChatTrace) {
  const transport: PortfolioChatTransport<T> = new PortfolioChatTransport<T>({
    api: apiUrl(api), body: { ...body, contractVersion },
    fetch: async (input, init): Promise<Response> => {
      const observer = trace?.receiver()
      const response = await chatFetch(input, init)
      if (observer && response.body) {
        observer.headers(response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() === 'text/event-stream')
        transport.observers.set(response.body, observer)
      }
      return response
    },
    prepareSendMessagesRequest: ({ messages, id, trigger, messageId, body }) => {
      // A fresh reading starts at its question. Older turns must not reappear on follow-up.
      const explicit = messages.map(item => item.role === 'user' && !!item.metadata?.newTopic).lastIndexOf(true)
      const reading = messages.map(item => item.role === 'assistant' && item.metadata?.continued === false).lastIndexOf(true)
      const topic = messages.slice(Math.max(0, explicit, reading - 1))
      const reference = topic.at(-1)?.metadata?.reference
      const redirectGoal = topic.at(-1)?.metadata?.redirectGoal
      const correction = topic.at(-1)?.metadata?.correction
      const reselect = topic.at(-1)?.metadata?.reselect
      const record = topic.at(-2)?.metadata?.decision
      const previousDecision = !reference && record ? { id: record.id, version: record.version } : undefined
      const outgoing = topic.slice(-20).flatMap(({ id, role, parts, metadata }) => {
        if (role !== 'user' || metadata?.localStudy) return []
        const text = parts.flatMap(part => part.type === 'text' ? [part.text] : []).join('\n').trim().slice(0, 2000)
        return text ? [{ id, role, parts: [{ type: 'text', text }] }] : []
      })
      // A response without sources breaks the chain. An ordinal selection keeps the original list.
      const previous = topic.at(-2)
      // A local reading plan is private unless the user explicitly refers to one of its items.
      const asksAboutPlan = /第\s*[一二三四五1-5]\s*(?:篇|条|个结果)|这篇|那篇|这两|前两篇|两者|这俩/.test(outgoing.at(-1)?.parts[0]?.text ?? '')
      const previousSources = previous && (!previous.metadata?.localStudy || asksAboutPlan) ? messageReferences(previous) : undefined
      let previousList
      if (previous?.metadata?.continued) {
        for (const reply of topic.slice(0, -2).reverse()) {
          if (reply.role !== 'assistant') continue
          const refs = messageReferences(reply)
          if (refs && refs.length > 1) { previousList = refs; break }
          if (!reply.metadata?.continued) break
        }
      }
      const previousTopic = topic.at(-2)?.parts.flatMap(part => {
        if (part.type !== 'tool-exploreSite' || part.state !== 'output-available') return []
        const result = siteResult.safeParse(part.output)
        return result.success ? [result.data.topic] : []
      })[0]
      trace?.request(outgoing.length)
      return { body: { ...body, id, trigger, messageId, reference, redirectGoal, correction, reselect, previousDecision, previousSources, previousList, previousTopic, messages: outgoing, trace: trace ? true : undefined } }
    },
  })
  return transport
}
