import {
  APICallError,
  consumeStream,
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from 'ai';
import { readChatInput } from '@/lib/chat-input';
import { getChatModel, INTERVIEWER_INSTRUCTIONS } from '@/lib/chat-model';
import { readUsage } from '@/lib/chat-usage';
import { demoOwner } from '@/lib/demo-auth';
import { questionTools } from '@/lib/question-tool';
import { MAX_MESSAGES } from '@/lib/session-contract';
import { commitHistory, loadSession, StaleSessionError } from '@/lib/session-store';

export const runtime = 'nodejs';

const QUESTION_BANK_INSTRUCTIONS = [
  '你是资深前端面试官，用中文出题。',
  '根据用户描述推断 getQuestions 的主题、难度与数量。',
  '用户未给出时，默认 React、中等难度、3 道题。数量限制在 1 到 5。',
  '拿到工具结果后，按返回顺序逐条出题。每道题的第一行原样写「题号 + 题面」，下一行简述考察点。',
  '题号必须逐字使用结果中的 id，题面使用对应的 title。返回几道就列几道。',
  '命中不足时说明实际条数，空结果时建议调整条件；工具失败时说明无法查题。',
  '不要把自己补写的题目标为题库结果。不要给出完整答案。',
].join('\n');

function pendingHistory(
  history: UIMessage[],
  user: { id: string; text: string },
  trigger: 'submit-message' | 'regenerate-message',
) {
  const previousQuestion = history.at(-2);
  if (trigger === 'regenerate-message' && history.at(-1)?.role === 'assistant' &&
      previousQuestion?.role === 'user' && previousQuestion.id === user.id) {
    return history.slice(0, -1);
  }
  if (history.some(message => message.id === user.id)) return null;
  if (history.length >= MAX_MESSAGES) return null;
  const current: UIMessage = { id: user.id, role: 'user', parts: [{ type: 'text', text: user.text }] };
  return [...history, current];
}

export async function POST(request: Request) {
  const requestId = crypto.randomUUID();
  const headers = { 'Cache-Control': 'no-store, no-transform', 'X-Request-Id': requestId };
  const fail = (status: number, error: string) => Response.json({ error }, { status, headers });

  const owner = await demoOwner();
  if (!owner) return fail(401, 'unauthorized');
  const parsed = await readChatInput(request);
  if (!parsed.ok) return fail(parsed.status, parsed.error);
  const { sessionId, revision, user, trigger, thinking, useQuestionBank } = parsed.input;

  const session = await loadSession(owner, sessionId).catch((error: unknown) => {
    console.error('chat_history_read_failed', {
      requestId,
      kind: error instanceof Error ? error.name : 'UnknownError',
    });
  });
  if (session === undefined) return fail(503, 'history_unavailable');
  if (!session) return fail(404, 'session_not_found');
  if (revision !== session.revision) return fail(409, 'stale_chat');

  const pending = pendingHistory(session.messages, user, trigger);
  if (!pending) return fail(409, 'invalid_turn');
  const model = getChatModel();
  if (!model) return fail(503, 'model_not_configured');
  const messages = await convertToModelMessages(pending.map(message => ({
    ...message,
    parts: message.parts.filter(part => part.type === 'text' && part.text.trim()),
  })));

  const result = streamText({
    model,
    messages,
    instructions: useQuestionBank ? QUESTION_BANK_INSTRUCTIONS : INTERVIEWER_INSTRUCTIONS,
    tools: useQuestionBank ? questionTools : undefined,
    stopWhen: stepCountIs(useQuestionBank ? 2 : 1),
    prepareStep: useQuestionBank
      ? ({ stepNumber }) => stepNumber === 0
        ? { toolChoice: { type: 'tool', toolName: 'getQuestions' } }
        : { activeTools: [], toolChoice: 'none' }
      : undefined,
    providerOptions: {
      deepseek: thinking
        ? { thinking: { type: 'enabled' }, reasoningEffort: 'high' }
        : { thinking: { type: 'disabled' } },
    },
    maxOutputTokens: thinking ? 3072 : useQuestionBank ? 1000 : 512,
    timeout: thinking || useQuestionBank ? 60_000 : 30_000,
    maxRetries: 0,
    abortSignal: request.signal,
    onStepEnd({ stepNumber, finishReason, toolCalls, toolResults }) {
      if (useQuestionBank) {
        console.info('question_bank_step', {
          requestId, stepNumber, finishReason,
          toolCalls: toolCalls.length, toolResults: toolResults.length,
        });
      }
    },
    onError({ error }) {
      console.error('chat_stream_error', {
        requestId,
        kind: error instanceof Error ? error.name : 'UnknownError',
        upstreamStatus: APICallError.isInstance(error) ? error.statusCode : undefined,
      });
    },
  });

  const stream = createUIMessageStream({
    execute({ writer }) {
      writer.merge(toUIMessageStream({
        stream: result.stream,
        originalMessages: pending,
        generateMessageId: () => crypto.randomUUID(),
        sendReasoning: thinking,
        messageMetadata({ part }) {
          return part.type === 'finish' ? readUsage(part.totalUsage) : undefined;
        },
        onError: () => '面试官暂时无法生成答复，请稍后重试。',
        async onEnd({ messages: finalHistory, responseMessage, isAborted, isCancelled, outcome, finishReason }) {
          if (isAborted || isCancelled || request.signal.aborted || outcome.status !== 'completed') return;
          const hasText = responseMessage.parts.some(part => part.type === 'text' && part.text.trim());
          if (!hasText || (finishReason !== 'stop' && finishReason !== 'length')) return;

          const nextRevision = await commitHistory(owner, session, finalHistory);
          console.info('chat_history_committed', { requestId, sessionId, revision: nextRevision });
          writer.write({
            type: 'data-session-commit',
            data: { sessionId, revision: nextRevision },
            transient: true,
          });
        },
      }));
    },
    onError(error) {
      if (error instanceof StaleSessionError) return 'stale_chat';
      console.error('chat_history_write_failed', {
        requestId,
        kind: error instanceof Error ? error.name : 'UnknownError',
      });
      return 'history_save_failed';
    },
  });

  return createUIMessageStreamResponse({
    headers: { ...headers, 'Content-Type': 'text/event-stream; charset=utf-8' },
    consumeSseStream: consumeStream,
    stream,
  });
}