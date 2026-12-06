import { useState } from 'react'
import ArticleTable from '../../ArticleTable'

// The model returned three text deltas: “你好”, “青”, “梧”.
const steps = [
  {
    bytes: '等待响应体',
    decoded: '—',
    pending: '—',
    events: '—',
    reply: '',
  },
  {
    bytes: 'data: {"content":"  +  E4',
    decoded: 'data: {"content":"',
    pending: '「你」还少两个字节，解码器暂存 E4。',
    events: '—',
    reply: '',
  },
  {
    bytes: 'BD A0 E5 A5 BD  +  "}  +  \\r',
    decoded: '你好"}\\r',
    pending: '文字已解码。保留末尾 CR，等下一批确认行尾。',
    events: '—',
    reply: '',
  },
  {
    bytes: '\\n\\r\\n',
    decoded: '\\n\\r\\n',
    pending: '空行到齐，可以派发一条完整事件。',
    events: 'data → {"content":"你好"}',
    reply: '你好',
  },
  {
    bytes: 'data: {"content":"青"}\\n\\n',
    decoded: 'data: {"content":"青"}\\n\\n',
    pending: '事件缓冲已清空。',
    events: 'data → {"content":"青"}',
    reply: '你好青',
  },
  {
    bytes: 'data: {"content":"梧"}\\n\\ndata: [DONE]\\n\\n',
    decoded: 'data: {"content":"梧"}\\n\\ndata: [DONE]\\n\\n',
    pending: '事件缓冲已清空。',
    events: 'data → {"content":"梧"}，随后收到 [DONE]',
    reply: '你好青梧',
  },
  {
    bytes: '响应体结束（EOF）',
    decoded: '—',
    pending: '事件缓冲已清空。',
    events: '—',
    reply: '你好青梧',
  },
]

const comparison = [
  { label: '普通 JSON，整段显示', progressive: false },
  { label: 'SSE，读完再显示', progressive: false },
  { label: 'SSE，边解析边显示', progressive: true },
]

export default function SseReplyDemo() {
  const [stepIndex, setStepIndex] = useState(0)
  const step = steps[stepIndex]
  const finished = stepIndex === steps.length - 1
  const rows = [
    ['本次字节块', step.bytes],
    ['解码后的片段', step.decoded],
    ['解析器缓冲', step.pending],
    ['派发的事件', step.events],
  ]

  return <figure
    className="mx-0 my-6 rounded-lg border border-solid p-4"
    style={{ background: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
  >
    <figcaption className="font-semibold">同一条回复，三种显示方式</figcaption>
    <p>逐批回放一次真实 DeepSeek 回复「你好青梧」。演示只保留正文和结束事件，省略其他字段，并重新切分字节。</p>
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" disabled={finished} onClick={() => setStepIndex(index => index + 1)}>接收下一步</button>
      <button type="button" disabled={stepIndex === 0} onClick={() => setStepIndex(0)}>重置演示</button>
      <span role="status" className="text-sm">
        {finished ? '响应体已结束' : '步骤 ' + stepIndex + ' / ' + (steps.length - 1)}
      </span>
    </div>
    <ArticleTable aria-label="三种方式的气泡内容" style={{ display: 'table', tableLayout: 'fixed' }}>
      <thead><tr><th scope="col">读取方式</th><th scope="col">气泡此刻显示</th></tr></thead>
      <tbody>{comparison.map(({ label, progressive }) => <tr key={label}>
        <th scope="row">{label}</th>
        <td>{(progressive || finished) && step.reply ? step.reply : '等待内容'}</td>
      </tr>)}</tbody>
    </ArticleTable>
    <details>
      <summary>查看 SSE 字节、缓冲和事件</summary>
      <dl className="mb-0">
        {rows.map(([label, value]) => <div key={label} className="mt-2">
          <dt className="text-sm font-semibold">{label}</dt>
          <dd className="ml-0" style={{ overflowWrap: 'anywhere' }}>
            {label === '本次字节块' || label === '解码后的片段' ? <code>{value}</code> : value}
          </dd>
        </div>)}
      </dl>
    </details>
  </figure>
}
