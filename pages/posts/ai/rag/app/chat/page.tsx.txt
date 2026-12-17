// app/chat/page.tsx
'use client';

import { Fragment, useState } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, type UIMessage } from 'ai';

type Source = {
  n: number;
  chunkId: string;
  content: string;
  score: number;
  sourceFile: string;
  page: number | null;
  headingPath: string[];
  start: number;
  end: number;
};

type RagMessage = UIMessage<unknown, { sources: Source[] }>;

const MAX_QUESTION_LENGTH = 1000;

function describeError(error: Error) {
  let code: unknown = error.message;
  if (error.message.startsWith('{')) {
    try {
      code = JSON.parse(error.message)?.error;
    } catch {
      // 非标准响应使用通用提示，避免向用户展示原始响应。
    }
  }
  switch (code) {
    case 'INVALID_QUESTION':
      return '请输入 1 到 ' + MAX_QUESTION_LENGTH + ' 个字符的问题。';
    case 'INVALID_K':
      return '检索参数异常，请刷新页面后重试。';
    case 'CHAT_CONFIG_MISSING':
      return '对话服务尚未配置，请联系管理员。';
    case '知识库检索失败，请重试或检查索引配置。':
    case '回答生成失败，请重试并检查模型服务。':
      return code;
    default:
      return '请求失败，请检查网络连接或稍后重试。';
  }
}

const transport = new DefaultChatTransport<RagMessage>({
  api: '/api/chat',
  prepareSendMessagesRequest({ messages }) {
    const last = messages.findLast(message => message.role === 'user');
    const question = last?.parts
      .filter(part => part.type === 'text')
      .map(part => part.text).join('') ?? '';
    if (!question.trim() || question.length > MAX_QUESTION_LENGTH) {
      throw new Error('INVALID_QUESTION');
    }
    return { body: { question } };
  },
});

function Answer({ messageId, text, sources }: {
  messageId: string; text: string; sources: Source[];
}) {
  return <div style={{ whiteSpace: 'pre-wrap' }}>
    {text.split(/(\[\d+\])/g).map((part, i) => {
      const match = /^\[(\d+)\]$/.exec(part);
      if (!match) return <Fragment key={i}>{part}</Fragment>;

      const source = sources.find(s => s.n === Number(match[1]));
      if (!source) return <span key={i} title="本轮没有这个来源">{part}⚠</span>;

      const id = `src-${messageId}-${source.n}`;
      return <a key={i} className="font-semibold text-blue-700 underline underline-offset-2 hover:text-blue-900 dark:text-blue-300 dark:hover:text-blue-100" href={`#${id}`} onClick={() => {
        const el = document.getElementById(id);
        if (el instanceof HTMLDetailsElement) el.open = true;
      }}>{part}</a>;
    })}
  </div>;
}

export default function ChatPage() {
  const [input, setInput] = useState('');
  const { messages, sendMessage, stop, status, error } =
    useChat<RagMessage>({ transport });
  const busy = status === 'submitted' || status === 'streaming';

  return <main style={{ maxWidth: 760, margin: '40px auto', padding: 16 }}>
    <h1>文档问答</h1>
    <p>当前只检索配置的文档。每次请写完整问题；点击回答中的编号可核对原文。</p>

    {messages.map(m => {
      const text = m.parts.filter(p => p.type === 'text').map(p => p.text).join('');
      const part = m.parts.find(p => p.type === 'data-sources');
      const sources = part?.type === 'data-sources' ? part.data : [];

      return <article key={m.id} style={{ margin: '24px 0' }}>
        <strong>{m.role === 'user' ? '你' : '知识库助手'}</strong>
        {m.role === 'user' ? <p>{text}</p> :
          <Answer messageId={m.id} text={text} sources={sources} />}

        {sources.length > 0 && <section aria-label="本轮检索候选">
          <small>本轮候选原文；只有回答标注的编号才是它声称使用的证据。</small>
          {sources.map(s => <details key={s.chunkId} id={`src-${m.id}-${s.n}`}>
            <summary>
              [{s.n}] {s.sourceFile} · {s.page !== null
                ? `第 ${s.page} 页` : s.headingPath.join(' / ') || '无标题区'}
            </summary>
            <p style={{ whiteSpace: 'pre-wrap' }}>{s.content}</p>
            <small>chunk：{s.chunkId} · 偏移：{s.start}–{s.end}</small>
          </details>)}
        </section>}
      </article>;
    })}

    <form onSubmit={e => {
      e.preventDefault();
      const question = input.trim();
      if (!question || question.length > MAX_QUESTION_LENGTH || busy) return;
      setInput('');
      void sendMessage({ text: question });
    }}>
      <input aria-label="问题" value={input} maxLength={MAX_QUESTION_LENGTH}
        onChange={e => setInput(e.target.value)}
        placeholder="输入关于这份文档的问题" />
      {busy ? (
        <button type="button" onClick={() => void stop()}>停止</button>
      ) : (
        <button type="submit" disabled={!input.trim()}>发送</button>
      )}
    </form>
    <p aria-live="polite">{status === 'submitted' ? '正在检索资料…'
      : status === 'streaming' ? '正在接收回答…' : ''}</p>
    {error && <p role="alert">{describeError(error)}</p>}
  </main>;
}
