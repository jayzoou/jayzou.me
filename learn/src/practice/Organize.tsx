import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { areas, type Row } from './store'
import { request, getError } from './api'

const rules: [string, RegExp][] = [
  ['RAG', /RAG\b|向量|召回|重排|切分|检索|embedding|rerank|pgvector|知识库/i],
  ['Agent 与 MCP', /agent\b|MCP\b|工具调用|function.call|tool.call|智能体|LangGraph/i],
  ['前端', /react|next\.js|浏览器|前端|事件循环|渲染|dom\b|css\b|typescript|webpack|hydration|跨域|同源|闭包/i],
  [
    'LLM',
    /LLM\b|大模型|上下文|token|temperature|messages|多轮对话|提示词|prompt|deepseek|openai|模型|transformer|预训练|微调|自注意力|LoRA|SFT|RLHF|KV Cache|幻觉/i,
  ],
]
function suggest(q: Row) {
  for (const [key, value] of [
    ['题目', q.title],
    ['分组', q.day],
    ['主题', q.topic],
    ['来源', q.source ?? ''],
  ]) {
    const hits = rules.filter(([, match]) => match.test(value))
    if (hits.length > 1) return { area: '', why: '涉及多个方向，请选择' }
    if (hits.length) return { area: hits[0][0], why: key + '含「' + value.match(hits[0][1])?.[0] + '」' }
  }
  return { area: '', why: '暂无明确线索' }
}
export function Organize({ rows, close, done }: { rows: Row[]; close: () => void; done: (n: number) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [candidates] = useState(() => rows.slice(0, 200).map((q) => ({ ...q, ...suggest(q) })))
  const [chosen, set] = useState<Record<string, string>>({})
  const [busy, wait] = useState(false),
    [review, preview] = useState(false)
  const [error, warn] = useState('')
  const changes = candidates
    .filter((q) => chosen[q.id])
    .map((q) => ({ id: q.id, area: chosen[q.id], revision: q.revision }))
  useEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])
  async function submit() {
    wait(true)
    try {
      const data = await request<{ updated: number }>('/api/practice/areas', 'POST', { changes })
      done(data.updated)
    } catch (e) {
      warn(getError(e))
      wait(false)
    }
  }
  return (
    <dialog
      className="sort-dialog"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
    >
      <div className="between">
        <h2>{review ? '核对归类结果' : '批量归类'}</h2>
        <button disabled={busy} aria-label="关闭归类" onClick={close}>
          <X size={18} />
        </button>
      </div>
      <p>
        {review
          ? '只改以下题目的方向，题号、标题、答案、复习和面试记录都会保留。'
          : '根据题目、分组和来源提供建议。未选择的题目保持原样。'}
      </p>
      {!review && (
        <div className="p-actions">
          <button
            className="inline-link"
            onClick={() => set(Object.fromEntries(candidates.map((q) => [q.id, chosen[q.id] || q.area])))}
          >
            采用明确建议
          </button>
          <select
            aria-label="批量指定方向"
            value=""
            onChange={(e) => set(Object.fromEntries(candidates.map((q) => [q.id, e.target.value])))}
          >
            <option value="" disabled>
              全部设为…
            </option>
            {areas.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
          <button className="quiet" onClick={() => set({})}>
            清空选择
          </button>
        </div>
      )}
      <div className="sort-items">
        {candidates
          .filter((q) => !review || chosen[q.id])
          .map((q) => (
            <div key={q.id}>
              <div>
                <small>
                  {q.day} · {q.area ? '建议 ' + q.area + ' · ' : ''}
                  {q.why}
                </small>
                <p>{q.title}</p>
              </div>
              {review ? (
                <strong className="mint">{chosen[q.id]}</strong>
              ) : (
                <select
                  aria-label={'归类 ' + q.title}
                  value={chosen[q.id] ?? ''}
                  onChange={(e) => set({ ...chosen, [q.id]: e.target.value })}
                >
                  <option value="">暂不处理</option>
                  {areas.map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
              )}
            </div>
          ))}
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="between">
        <small>
          本次选择 {changes.length} / {candidates.length} 题{rows.length > 200 ? ' · 每批最多 200 题' : ''}
        </small>
        {review ? (
          <div className="p-actions">
            <button disabled={busy} onClick={() => preview(false)}>
              返回调整
            </button>
            <button disabled={busy} className="primary" onClick={submit}>
              确认归类
            </button>
          </div>
        ) : (
          <button className="primary" disabled={!changes.length} onClick={() => preview(true)}>
            预览归类
          </button>
        )}
      </div>
    </dialog>
  )
}
