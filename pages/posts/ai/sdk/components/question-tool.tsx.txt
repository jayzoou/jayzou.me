import type { UIMessage } from 'ai';
import { questionResultSchema } from '@/lib/question-contract';

type ToolPart = Extract<UIMessage['parts'][number], { type: `tool-${string}` }>;

export default function QuestionTool({ part, active }: { part: ToolPart; active: boolean }) {
  const frame = 'rounded-md border border-neutral-200 bg-neutral-50 p-2 text-sm';

  if (part.state === 'input-streaming' || part.state === 'input-available') {
    return <p role="status" className={frame}>{active ? '正在检索题库…' : '题库检索未完成。'}</p>;
  }
  if (part.state === 'output-error') {
    return <p className={frame}>题库检索失败，可以重试本轮。</p>;
  }
  if (part.state !== 'output-available') return null;

  const parsed = questionResultSchema.safeParse(part.output);
  if (!parsed.success) return <p className={frame}>题库返回的数据无法展示。</p>;

  const { requested, questions } = parsed.data;
  return (
    <section aria-label="题库检索结果" className={frame}>
      <p className="font-medium">题库检索结果 · 请求 {requested} 道，命中 {questions.length} 道</p>
      {questions.length === 0 ? (
        <p>当前条件下没有匹配题目，可以换一个主题或难度。</p>
      ) : (
        <ul>
          {questions.map(question => (
            <li key={question.id}><code>{question.id}</code> {question.title}</li>
          ))}
        </ul>
      )}
    </section>
  );
}