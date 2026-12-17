'use client';

import { useChat } from '@ai-sdk/react';
import type { UIMessage } from 'ai';
import { useRouter } from 'next/navigation';
import { interviewTransport } from '@/lib/interview-transport';
import MessageContent from '@/components/message-content';
import { ChatGettingStarted, WaitingSkeleton } from '@/components/chat-getting-started';
import { MAX_MESSAGES, sessionCommitSchema } from '@/lib/session-contract';
import { useEffect, useRef, useState, type FormEvent } from 'react';

type Problem = 'stopped' | 'failed';
type Attempt = {
  outcome: Problem | 'complete';
  disconnected?: boolean;
  committed?: boolean;
  conflict?: boolean;
};

type ChatProps = { sessionId: string; initialRevision: number; initialMessages: UIMessage[] };
type ChatMode = 'normal' | 'thinking' | 'question-bank';

export default function InterviewChat({ sessionId, initialRevision, initialMessages }: ChatProps) {
  const router = useRouter();
  const revision = useRef(initialRevision);
  const [draft, setDraft] = useState('');
  const [mode, setMode] = useState<ChatMode>('normal');
  const thinking = mode === 'thinking';
  const useQuestionBank = mode === 'question-bank';
  const [running, setRunning] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [notice, setNotice] = useState('');
  const [failureHint, setFailureHint] = useState('');
  const activeRun = useRef<Attempt | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const follow = useRef(true);

  const { messages, status, sendMessage, stop, regenerate, setMessages, clearError } = useChat({
    id: sessionId,
    messages: initialMessages,
    transport: interviewTransport,
    onData(part) {
      const attempt = activeRun.current;
      if (!attempt || part.type !== 'data-session-commit') return;
      const receipt = sessionCommitSchema.safeParse(part.data);
      if (!receipt.success || receipt.data.sessionId !== sessionId ||
          receipt.data.revision !== revision.current + 1) return;
      revision.current = receipt.data.revision;
      attempt.committed = true;
      attempt.outcome = 'complete';
    },
    onError(error) {
      const attempt = activeRun.current;
      if (attempt && error.message.includes('stale_chat')) attempt.conflict = true;
    },
    onFinish({ isAbort, isDisconnect }) {
      const attempt = activeRun.current;
      if (!attempt || attempt.committed) return;
      attempt.disconnected = isDisconnect;
      if (isAbort) attempt.outcome = 'stopped';
    },
  });

  useEffect(() => () => { void stop(); }, [stop]);

  const sdkBusy = status === 'submitted' || status === 'streaming';
  const busy = running || sdkBusy;
  const overHistoryLimit = messages.length >= MAX_MESSAGES;
  const canSend = !busy && !problem && !overHistoryLimit && Boolean(draft.trim());

  useEffect(() => {
    const list = listRef.current;
    if (list && follow.current) list.scrollTop = list.scrollHeight;
  }, [messages]);

  // ② 同一个执行入口负责抢锁、观察结局和恢复旧答复。
  async function runChat(task: () => Promise<void>, saved: UIMessage[] | null = null) {
    if (activeRun.current) return;
    const attempt: Attempt = { outcome: 'failed' };
    activeRun.current = attempt;
    follow.current = true;
    setRunning(true);
    setProblem(null);
    setNotice('');
    setFailureHint('');

    try {
      await task();
    } catch {
      // 少数在 SDK 发请求前抛出的错误也走同一收尾。
      if (!attempt.committed) attempt.outcome = 'failed';
    } finally {
      if (attempt.outcome !== 'complete') {
        const stopped = attempt.outcome === 'stopped';
        const hint = attempt.conflict ? '会话已在其他页面更新，请刷新查看最新历史。'
          : attempt.disconnected || !navigator.onLine ? '网络连接中断。'
          : '本轮请求未完成。';
        if (saved) {
          setMessages(saved);
          clearError();
          setNotice(stopped ? '已停止重新生成，保留上次答复。' : hint + '已恢复上次答复。');
        } else {
          if (!stopped) setFailureHint(hint);
          setProblem(attempt.outcome);
        }
      }
      activeRun.current = null;
      setRunning(false);
      if (attempt.committed) router.refresh();
    }
  }

  // ③ 三个入口分别决定怎样发送、重跑或放弃本轮。
  function sendPrompt(text: string, selectedMode: ChatMode) {
    if (busy || problem || overHistoryLimit || activeRun.current || !text.trim()) return;
    setDraft('');
    void runChat(() => sendMessage({ text: text.trim() }, {
      body: {
        revision: revision.current,
        thinking: selectedMode === 'thinking',
        useQuestionBank: selectedMode === 'question-bank',
      },
    }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (canSend) sendPrompt(draft, mode);
  }

  function regenerateLast() {
    if (busy || activeRun.current || messages.length === 0) return;
    const last = messages.at(-1);
    const saved = !problem && last?.role === 'assistant' ? messages.slice() : null;
    void runChat(() => regenerate({ body: { revision: revision.current, thinking, useQuestionBank } }), saved);
  }

  function discardLast() {
    if (busy || activeRun.current || !problem) return;
    const index = messages.findLastIndex(message => message.role === 'user');
    if (index >= 0) setMessages(messages.slice(0, index));
    clearError();
    setProblem(null);
    setNotice('已放弃本轮，可以发一个新问题。');
  }

  let statusLabel = '可以发送消息。';
  if (notice) statusLabel = notice;
  if (overHistoryLimit && !problem) statusLabel = '已达到本次练习的历史上限，请新建会话。';
  if (status === 'submitted' || (running && !sdkBusy)) statusLabel = '等待面试官回复…';
  if (status === 'streaming') statusLabel = '面试官正在回复…';
  if (problem === 'stopped') statusLabel = '已停止。可以重新生成或放弃本轮。';

  return (
    <section aria-label="面试对话" className="space-y-4">
      <label className="flex flex-wrap items-center gap-2 text-sm">
        对话模式
        <select
          value={mode}
          disabled={busy || problem !== null}
          className="rounded border border-neutral-300 px-2 py-1"
          onChange={event => {
            const value = event.currentTarget.value;
            if (value === 'normal' || value === 'thinking' || value === 'question-bank') {
              setMode(value);
            }
          }}
        >
          <option value="normal">普通对话</option>
          <option value="thinking">深度思考</option>
          <option value="question-bank">题库出题</option>
        </select>
      </label>
      {messages.length === 0 && !busy ? (
        <ChatGettingStarted disabled={Boolean(draft.trim())} onPick={prompt => {
          setMode('normal');
          sendPrompt(prompt, 'normal');
        }} />
      ) : (
      <ol
        ref={listRef}
        aria-label="聊天记录"
        className="h-[min(48vh,28rem)] space-y-3 overflow-y-auto rounded-lg border border-neutral-200 p-3"
        onScroll={event => {
          const list = event.currentTarget;
          follow.current = list.scrollHeight - list.clientHeight - list.scrollTop <= 32;
        }}
      >
        {messages.map((message, index) => (
          <li key={message.id} className="rounded-lg bg-white p-3 text-sm">
            <strong>{message.role === 'user' ? '你' : '面试官'}</strong>
            <MessageContent
              message={message}
              toolActive={busy && index === messages.length - 1}
            />
          </li>
        ))}
        {busy && messages.at(-1)?.role !== 'assistant' && (
          <li aria-hidden="true"><WaitingSkeleton /></li>
        )}
      </ol>
      )}

      <p role="status" className="text-sm text-neutral-600">{statusLabel}</p>
      {problem === 'failed' && (
        <p role="alert" className="text-sm text-red-700">
          {failureHint} 你可以重试本轮或放弃这次尝试。
        </p>
      )}

      <form onSubmit={submit} className="space-y-2">
        <label htmlFor="answer" className="block text-sm font-medium">你的回答</label>
        <textarea
          id="answer"
          rows={3}
          maxLength={2000}
          value={draft}
          onChange={event => setDraft(event.target.value)}
          className="block w-full rounded-lg border border-neutral-300 bg-white p-2"
        />
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={!canSend} className="min-h-11 px-3">发送</button>
          {busy && <button type="button" onClick={stop} disabled={!sdkBusy} className="min-h-11 px-3">停止</button>}
          {messages.length > 0 && !busy && (
            <button type="button" onClick={regenerateLast} className="min-h-11 px-3">{problem === 'failed' ? '重试本轮' : '重新生成'}</button>
          )}
          {problem && !busy && (
            <button type="button" onClick={discardLast} className="min-h-11 px-3">放弃本轮</button>
          )}
        </div>
      </form>
    </section>
  );
}