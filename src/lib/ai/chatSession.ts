import { z } from 'zod'
import { sourceReferenceSchema } from '../../../shared/ai/contracts'
import type { PortfolioMessage } from '../../../shared/ai/contracts'

const storageKey = 'jay-ai-chat-v1'
const privacyKey = 'jay-ai-private'
let privateMode: boolean | undefined

export function isPrivateChat() {
  if (privateMode !== undefined) return privateMode
  try { return sessionStorage.getItem(privacyKey) === '1' } catch { return true }
}

export function setPrivateChat(enabled: boolean) {
  privateMode = enabled
  try {
    if (enabled) {
      sessionStorage.removeItem(storageKey)
      sessionStorage.setItem(privacyKey, '1')
    } else sessionStorage.removeItem(privacyKey)
  } catch { /* The in-memory guard still blocks every writer. */ }
}

const storageLimit = 200_000
const messagesSchema = z.array(z.unknown()).max(40)
const issueSchema = z.object({
  kind: z.enum(['stopped', 'interrupted', 'offline', 'timeout', 'limited', 'unavailable', 'request']),
  retryAt: z.number().int().positive().optional(),
})
export type ChatIssue = z.infer<typeof issueSchema>
const demoDraftSchema = z.object({ '/App.tsx': z.string().max(20000), '/styles.css': z.string().max(5000) })
export type DemoDraft = z.infer<typeof demoDraftSchema>
const sessionFields = z.object({
  draft: z.string().max(2000).default(''),
  pending: z.string().optional(),
  issues: z.record(z.string(), issueSchema).default({}),
  demoDraft: demoDraftSchema.optional(),
  reference: sourceReferenceSchema.extend({ title: z.string().max(4000), heading: z.string().max(4000).optional() }).optional(),
  newTopic: z.boolean().optional(),
})
export type ChatSession = z.infer<typeof sessionFields>
const sessionSchema = sessionFields.extend({ version: z.literal(2), messages: messagesSchema })
const legacySchema = z.object({ version: z.literal(1), messages: messagesSchema })
export const emptyChatSession: ChatSession = { draft: '', issues: {} }

export function chatTurns(messages: PortfolioMessage[]) {
  const turns: { question: PortfolioMessage; replies: PortfolioMessage[] }[] = []
  for (const message of messages) {
    if (message.role === 'user') turns.push({ question: message, replies: [] })
    else if (message.role === 'assistant') turns[turns.length - 1]?.replies.push(message)
  }
  return turns
}

export function loadChatSession(): { messages: unknown[]; session: ChatSession } {
  try {
    if (isPrivateChat()) return { messages: [], session: emptyChatSession }
    const raw = sessionStorage.getItem(storageKey)
    if (!raw) return { messages: [], session: emptyChatSession }
    const value: unknown = JSON.parse(raw)
    const parsed = sessionSchema.safeParse(value)
    if (parsed.success) {
      const { messages, draft, pending, issues, demoDraft, reference, newTopic } = parsed.data
      return {
        messages,
        session: { draft, demoDraft, reference, newTopic, issues: pending ? { ...issues, [pending]: { kind: 'interrupted' } } : issues },
      }
    }
    const legacy = legacySchema.safeParse(value)
    if (legacy.success) return { messages: legacy.data.messages, session: emptyChatSession }
  } catch { /* The current conversation can still run without session storage. */ }
  return { messages: [], session: emptyChatSession }
}

export function saveChatSession(session: ChatSession, messages: PortfolioMessage[]) {
  if (isPrivateChat()) return
  if (session.pending && !messages.some(message => message.id === session.pending)) return
  const turns = chatTurns(messages).slice(-40)
  try {
    while (turns.length) {
      const retained = turns.flatMap(({ question, replies }) => [question, ...replies])
      const issues = Object.fromEntries(turns.flatMap(({ question }) => {
        const issue = session.issues[question.id]
        return issue ? [[question.id, issue]] : []
      }))
      const value = JSON.stringify({ version: 2, ...session, issues, messages: retained })
      if (retained.length <= 40 && value.length <= storageLimit) {
        sessionStorage.setItem(storageKey, value)
        return
      }
      if (turns.length === 1) {
        sessionStorage.setItem(storageKey, JSON.stringify({
          version: 2, ...session, issues,
          pending: turns[0].question.id, messages: [turns[0].question],
        }))
        return
      }
      turns.shift()
    }
    sessionStorage.setItem(storageKey, JSON.stringify({ version: 2, ...session, issues: {}, messages: [] }))
  } catch { /* Storage may be disabled or full. */ }
}
