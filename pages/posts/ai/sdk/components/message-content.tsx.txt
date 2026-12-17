'use client';

import type { UIMessage } from 'ai';
import { useRef, useState, type ComponentProps } from 'react';
import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import QuestionTool from '@/components/question-tool';
import MessageUsage from '@/components/message-usage';

const codePlugins = [[rehypeHighlight, { detect: false }]] satisfies
  NonNullable<ComponentProps<typeof Markdown>['rehypePlugins']>;

function CodeBlock({ children, className }: ComponentProps<'pre'>) {
  const block = useRef<HTMLPreElement>(null);
  const [feedback, setFeedback] = useState('');

  async function copyCode() {
    const text = block.current?.querySelector('code')?.textContent;
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setFeedback('已复制代码。');
    } catch {
      setFeedback('剪贴板不可用，请选择代码手动复制。');
    }
  }

  return (
    <div className="my-3 min-w-0 max-w-full rounded-md border border-neutral-200 bg-neutral-50">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 px-3 py-2">
        <span role="status" className="text-xs text-neutral-600">{feedback}</span>
        <button type="button" onClick={copyCode} className="text-xs underline">复制代码</button>
      </div>
      <pre ref={block} data-code-scroll className={['m-0 overflow-x-auto whitespace-pre [overflow-wrap:normal] p-3', className].filter(Boolean).join(' ')}>
        {children}
      </pre>
    </div>
  );
}

const components: Components = {
  pre: ({ children, className }) => <CodeBlock className={className}>{children}</CodeBlock>,
  a: ({ href, children }) => href ? <a href={href}>{children}</a> : <span>{children}</span>,
  table: ({ children }) => (
    <div className="max-w-full overflow-x-auto">
      <table className="w-max min-w-full border-collapse [&_td]:border [&_td]:p-2 [&_th]:border [&_th]:p-2">
        {children}
      </table>
    </div>
  ),
};

export default function MessageContent({ message, toolActive }: { message: UIMessage; toolActive: boolean }) {
  let text = '';
  let reasoning = '';
  for (const part of message.parts) {
    if (part.type === 'text') text += part.text;
    if (part.type === 'reasoning') reasoning += part.text;
  }

  if (message.role !== 'assistant') {
    return <p className="whitespace-pre-wrap wrap-anywhere">{text}</p>;
  }

  return (
    <div className="space-y-2 wrap-anywhere [&_h1]:font-semibold [&_h2]:font-semibold [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5 [&_a]:underline">
      {reasoning.trim() && (
        <details className="rounded-md border border-neutral-200 bg-neutral-50 p-2">
          <summary className="cursor-pointer text-sm font-medium">模型推理</summary>
          <p className="mt-2 whitespace-pre-wrap text-sm text-neutral-700">{reasoning}</p>
        </details>
      )}
      {message.parts.map(part =>
        part.type === 'tool-getQuestions' ? (
          <QuestionTool key={part.toolCallId} part={part} active={toolActive} />
        ) : null,
      )}
      {text && (
        <Markdown remarkPlugins={[remarkGfm]} rehypePlugins={codePlugins}
          skipHtml disallowedElements={['img']} components={components}>
          {text}
        </Markdown>
      )}
      <MessageUsage metadata={message.metadata} />
    </div>
  );
}