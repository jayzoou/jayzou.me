import assert from 'node:assert/strict'
import { DefaultChatTransport, readUIMessageStream } from 'ai'
import type { createApp } from '../src/app.js'
import type { PortfolioMessage } from '../../shared/ai/contracts.js'

export const chunk = (delta: unknown, finish: string | null = null) => ({ id: 'completion-test', object: 'chat.completion.chunk', created: 1, model: 'qwen-plus', choices: [{ index: 0, delta, finish_reason: finish }] })
export const sse = (...chunks: unknown[]) => new Response([...chunks, { choices: [], usage: { prompt_tokens: 100, completion_tokens: 50 } }].map(value => `data: ${JSON.stringify(value)}\n\n`).join('') + 'data: [DONE]\n\n', { headers: { 'Content-Type': 'text/event-stream' } })

export async function readReply(app: ReturnType<typeof createApp>, messages: PortfolioMessage[], api = '/api/chat', body = {}) {
  const transport = new DefaultChatTransport<PortfolioMessage>({ api: `http://local${api}`, body, fetch: async (input, init) => app.request(input, init) })
  const stream = await transport.sendMessages({ trigger: 'submit-message', chatId: 'live-test', messageId: undefined, messages, abortSignal: undefined })
  let result: PortfolioMessage | undefined
  for await (const value of readUIMessageStream<PortfolioMessage>({ stream, terminateOnError: true })) result = value
  assert.ok(result)
  return result
}
