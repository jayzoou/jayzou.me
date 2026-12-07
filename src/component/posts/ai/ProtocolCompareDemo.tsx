import { useState } from 'react'
import ArticleTable from '../../ArticleTable'

// 同一条回复「你好青梧」，两种帧契约。字段有删减，只保留正文与结束标记。
const steps = [
  {
    label: '等待响应体',
    deepseek: '—',
    ui: '—',
    reply: '',
  },
  {
    label: '连接建立，双方各自开场',
    deepseek: 'data: {"choices":[{"delta":{"role":"assistant"}}]}',
    ui: 'data: {"type":"start"}\ndata: {"type":"start-step"}\ndata: {"type":"text-start","id":"t1"}',
    reply: '',
  },
  {
    label: '第一段正文',
    deepseek: 'data: {"choices":[{"delta":{"content":"你好"}}]}',
    ui: 'data: {"type":"text-delta","id":"t1","delta":"你好"}',
    reply: '你好',
  },
  {
    label: '第二段正文',
    deepseek: 'data: {"choices":[{"delta":{"content":"青"}}]}',
    ui: 'data: {"type":"text-delta","id":"t1","delta":"青"}',
    reply: '你好青',
  },
  {
    label: '第三段正文',
    deepseek: 'data: {"choices":[{"delta":{"content":"梧"}}]}',
    ui: 'data: {"type":"text-delta","id":"t1","delta":"梧"}',
    reply: '你好青梧',
  },
  {
    label: '结束标记',
    deepseek: 'data: {"choices":[{"finish_reason":"stop"}]}\ndata: [DONE]',
    ui: 'data: {"type":"text-end","id":"t1"}\ndata: {"type":"finish-step"}\ndata: {"type":"finish"}\ndata: [DONE]',
    reply: '你好青梧',
  },
]

export default function ProtocolCompareDemo() {
  const [stepIndex, setStepIndex] = useState(0)
  const [consumer, setConsumer] = useState<'ui' | 'deepseek'>('ui')
  const step = steps[stepIndex]
  const finished = stepIndex === steps.length - 1

  return <figure
    className="mx-0 my-6 rounded-lg border border-solid p-4"
    style={{ background: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
  >
    <figcaption className="font-semibold">同一条回复，两种帧契约</figcaption>
    <p>逐批回放同一条回复「你好青梧」。左列是徒手透传接口里 DeepSeek 的原始帧，右列是 AI SDK 交给 useChat 的 UI 帧。两者都是 SSE，都以 [DONE] 结束，但帧里的 JSON 字段由各自协议定义。</p>
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" disabled={finished} onClick={() => setStepIndex(index => index + 1)}>接收下一步</button>
      <button type="button" disabled={stepIndex === 0} onClick={() => setStepIndex(0)}>重置演示</button>
      <span role="status" className="text-sm">
        {finished ? '响应体已结束' : '步骤 ' + stepIndex + ' / ' + (steps.length - 1)}：{step.label}
      </span>
    </div>
    <ArticleTable aria-label="两种协议的当前事件" style={{ display: 'table', tableLayout: 'fixed' }}>
      <thead><tr>
        <th scope="col">DeepSeek 原始帧（choices 契约）</th>
        <th scope="col">AI SDK UI 帧（type 契约）</th>
      </tr></thead>
      <tbody><tr>
        <td><code className="text-sm" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{step.deepseek}</code></td>
        <td><code className="text-sm" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{step.ui}</code></td>
      </tr></tbody>
    </ArticleTable>
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold">把哪一列喂给 useChat？</span>
      <button type="button" aria-pressed={consumer === 'ui'} onClick={() => setConsumer('ui')}>右列：UI 帧</button>
      <button type="button" aria-pressed={consumer === 'deepseek'} onClick={() => setConsumer('deepseek')}>左列：原始帧</button>
    </div>
    <div
      className="mt-2 rounded-md border border-solid p-3"
      style={{ borderColor: 'var(--color-border)' }}
      aria-live="polite"
    >
      <p className="text-sm font-semibold">模拟 useChat 的气泡</p>
      <p className="mb-0">{consumer === 'ui' ? (step.reply || '等待内容') : '（空）'}</p>
      {consumer === 'deepseek' && <p className="mb-0 text-sm">useChat 只认识 type 帧。choices 帧读不出正文，气泡始终为空。</p>}
    </div>
  </figure>
}