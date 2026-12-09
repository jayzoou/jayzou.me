import { useState } from 'react'
import ArticleTable from '../../ArticleTable'

// 取自 scripts/agent-lab/results/agent-runs.json 的 R1/R3/R5 trace（字段有删减）。
type LoopEvent = { step: number, kind: 'model' | 'tool' | 'guardrail', detail: string, tokens: number, calls?: number }
type RunKey = 'normal' | 'maxSteps' | 'timeout'
const runs: Record<RunKey, { label: string, status: string, events: LoopEvent[] }> = {
  normal: {
    label: '正常链路（真实模型）',
    status: 'completed',
    events: [
      { step: 1, kind: 'model', detail: '请求 repo_analyze_package_json + repo_list_components', tokens: 512 },
      { step: 1, kind: 'tool', detail: 'analyzePackageJson ok：依赖 2 / devDeps 2', tokens: 0, calls: 1 },
      { step: 1, kind: 'tool', detail: 'listComponents ok：4 个候选，未截断', tokens: 0, calls: 1 },
      { step: 2, kind: 'model', detail: '请求 read_component_file ×4', tokens: 819 },
      { step: 2, kind: 'tool', detail: 'Button / Card / Modal / nested/Deep 读取 ok（4 次调用）', tokens: 0, calls: 4 },
      { step: 3, kind: 'model', detail: '无工具调用，输出带证据编号的报告', tokens: 1528 },
    ],
  },
  maxSteps: {
    label: '步数护栏（假模型）',
    status: 'max_steps',
    events: [
      { step: 1, kind: 'model', detail: '仍请求 repo_list_components（剧本固定）', tokens: 120 },
      { step: 1, kind: 'guardrail', detail: 'steps >= maxSteps=1：不启动新工具，交付已有数据', tokens: 0 },
    ],
  },
  timeout: {
    label: '单工具超时（可取消定时器）',
    status: 'completed',
    events: [
      { step: 1, kind: 'model', detail: '请求 slow_probe', tokens: 120 },
      { step: 1, kind: 'tool', detail: 'TOOL_TIMEOUT：300ms 截止，等待被取消', tokens: 0, calls: 1 },
      { step: 2, kind: 'model', detail: '收到错误结果，输出「探针超时，已记录缺口」', tokens: 120 },
    ],
  },
}

export default function AgentLoopDemo() {
  const [run, setRun] = useState<RunKey>('normal')
  const [cursor, setCursor] = useState(0)
  const { label, status, events } = runs[run]
  const shown = events.slice(0, cursor)
  const steps = shown.filter(e => e.kind === 'model').length
  const toolCalls = shown.filter(e => e.kind === 'tool').reduce((total, e) => total + (e.calls ?? 1), 0)
  const tokens = shown.reduce((total, e) => total + e.tokens, 0)
  const finished = cursor === events.length

  return <figure
    className="mx-0 my-6 rounded-lg border border-solid p-4"
    style={{ background: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
  >
    <figcaption className="font-semibold">循环回放：步数、工具数与 token 是三个不同的计数器</figcaption>
    <p>逐步回放实验记录。注意正常链路里 3 步模型调用对应 6 次工具执行——一步可以请求多个工具；护栏命中时循环立即收尾，不再请求模型。</p>
    <div className="flex flex-wrap items-center gap-2">
      {(Object.keys(runs) as RunKey[]).map(key =>
        <button key={key} type="button" aria-pressed={run === key} onClick={() => { setRun(key); setCursor(0) }}>{runs[key].label}</button>)}
    </div>
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <button type="button" disabled={finished} onClick={() => setCursor(c => c + 1)}>执行下一事件</button>
      <button type="button" disabled={cursor === 0} onClick={() => setCursor(0)}>重置</button>
      <span role="status" className="text-sm">
        模型步数 {steps} · 工具调用 {toolCalls} · 累计 token {tokens}{finished ? ` · 终态 ${status}` : ''}
      </span>
    </div>
    <ArticleTable aria-label="循环事件回放" style={{ display: 'table', tableLayout: 'fixed' }}>
      <thead><tr>
        <th scope="col">步</th>
        <th scope="col">事件</th>
        <th scope="col">记录</th>
      </tr></thead>
      <tbody>{shown.map((event, index) => <tr key={index}>
        <td>{event.step}</td>
        <td>{event.kind === 'model' ? '模型调用' : event.kind === 'tool' ? '工具执行' : '护栏'}</td>
        <td>{event.detail}</td>
      </tr>)}</tbody>
    </ArticleTable>
    <p className="mb-0 text-sm">{label}：终态由程序判定，不由模型自述。</p>
  </figure>
}