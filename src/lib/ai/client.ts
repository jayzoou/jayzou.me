import type { ChatTrace } from './chatTrace'
import { DefaultChatTransport, type UIMessageChunk } from 'ai'
import { z } from 'zod'
import { artifactSchema, contactFormSchema, contractVersion, eventLoopHelpSchema, insightSchema, recommendationsSchema, resumeResultSchema, sectionSchema } from '../../../shared/ai/contracts'
import type { PortfolioMessage, ExploreMessage } from '../../../shared/ai/contracts'
import type { ChatIssue } from './chatSession'

export function apiUrl(path: string) {
  return `${(import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')}${path}`
}
export const messageSchemas = {
  metadataSchema: z.object({ simulated: z.boolean(), contractVersion: z.string() }).optional(),
  dataSchemas: { insight: insightSchema, eventLoopHelp: eventLoopHelpSchema, progress: z.object({ label: z.string() }) },
  tools: {
    showResumeSection: { inputSchema: z.object({ section: sectionSchema }), outputSchema: resumeResultSchema },
    recommendArticles: { inputSchema: z.object({ query: z.string() }), outputSchema: recommendationsSchema },
    openInteractiveDemo: { inputSchema: z.object({ topic: z.string() }), outputSchema: artifactSchema },
    sendOfferOrMessage: { inputSchema: z.object({}), outputSchema: contactFormSchema },
  },
}

export class ChatRequestError extends Error {
  constructor(readonly issue: ChatIssue) { super(issue.kind) }
}

async function chatFetch(input: RequestInfo | URL, init?: RequestInit) {
  let response: Response
  try { response = await fetch(input, init) } catch (error) {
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
    return super.processResponseStream(stream).pipeThrough(new TransformStream<UIMessageChunk, UIMessageChunk>({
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

export function createChatTransport<T extends PortfolioMessage | ExploreMessage = PortfolioMessage>(api = '/api/chat', body: Record<string, string> = {}, trace?: ChatTrace) {
  const transport: PortfolioChatTransport<T> = new PortfolioChatTransport<T>({
    api: apiUrl(api), body: { ...body, contractVersion },
    fetch: async (input, init): Promise<Response> => {
      const observer = trace?.receiver()
      const response = await chatFetch(input, init)
      if (observer && response.body) {
        observer.headers()
        transport.observers.set(response.body, observer)
      }
      return response
    },
    prepareSendMessagesRequest: ({ messages, id, trigger, messageId, body }) => {
      const recent = messages.slice(-20).flatMap(({ id, role, parts }) => {
        const text = parts.flatMap(part => part.type === 'text' ? [part.text] : []).join('\n').trim().slice(0, 2000)
        return text ? [{ id, role, parts: [{ type: 'text', text }] }] : []
      })
      const start = recent.findIndex(message => message.role === 'user')
      const latestSources = messages.slice().reverse().flatMap(message => message.parts.slice().reverse().flatMap(part => {
        if (part.type !== 'tool-recommendArticles' || part.state !== 'output-available') return []
        const parsed = recommendationsSchema.safeParse(part.output)
        return parsed.success ? [parsed.data.articles] : []
      })).find(articles => articles.length)
      const previousSources = latestSources?.map(({ path, anchor }) => ({ path, anchor }))
      const outgoing = recent.slice(Math.max(start, 0))
      trace?.request(outgoing.length)
      return { body: { ...body, id, trigger, messageId, previousSources, messages: outgoing, trace: trace ? true : undefined } }
    },
  })
  return transport
}
