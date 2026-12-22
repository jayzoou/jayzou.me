import { useState } from 'react'
import { ArrowRight, RefreshCw, Unplug } from 'lucide-react'
import { ScenarioSwitch, DataInspector, ExecutionTimeline } from '../../shared/experiments/LabControls'
import { streamAt } from './stream'
import { greeting } from '../../shared/ai/streamLab'
import { sdkDefaults } from '../../shared/ai/sdkState'
import { sessionRun } from '../../shared/ai/sdkLab'
import { Cat } from './NightDesk'

type Props = { onTry: () => void }

const modes = ['覆盖', '读取 text', '更新函数'] as const
type Mode = typeof modes[number]
const batches = ['同一批到达', '分两批到达'] as const
type Batch = typeof batches[number]

function Queue({ batch, onTry }: Props & { batch: Batch }) {
  const [text, setText] = useState('')
  const [mode, select] = useState<Mode>()
  const [step, advance] = useState(0)
  const [trace, record] = useState<string[]>([])
  const groups = batch === batches[0] ? [['还', '有', '货']] : [['还'], ['有', '货']]
  function send(choice: Mode) {
    onTry()
    const again = choice !== mode || step === groups.length
    const index = again ? 0 : step
    const snapshot = again ? '' : text
    if (again) setText('')
    let predicted = snapshot
    const rows = groups[index].map(part => {
      const before = choice === '覆盖' ? '' : choice === '读取 text' ? snapshot : predicted
      predicted = before + part
      if (choice === '覆盖') setText(part)
      else if (choice === '读取 text') setText(snapshot + part)
      else setText(t => t + part)
      return (choice === '覆盖' ? '直接写入' : '「' + before + '」+ ') + '「' + part + '」 → ' + predicted
    })
    record(again ? rows : [...trace, ...rows])
    select(choice)
    advance(index + 1)
  }
  const finished = step === groups.length
  return <>
    <div className="queue">
      <div className="packet">{groups.map((items, i) => <div key={i} className={step > i ? 'sent' : ''}>
        {items.map(c => <span key={c}>{c}</span>)}
      </div>)}</div>
      <ArrowRight size={19}/><output aria-label="回复气泡">{text || '等待写入'}</output>
    </div>
    <div className="methods">{['setText(part)', 'setText(text + part)', 'setText(t => t + part)'].map((code, i) =>
      <button key={code} aria-pressed={mode === modes[i]} onClick={() => send(modes[i])}><code>{code}</code></button>)}</div>
    {mode && !finished && <button className="primary" onClick={() => send(mode)}>发送第二批 <ArrowRight size={16}/></button>}
    <div className="log" aria-live="polite">
      {!mode ? '选一行代码，运行这段循环。' : <>
        <small>更新队列 · 已收到 {step} / {groups.length} 批</small>
        {trace.map(row => <code key={row}>{row}</code>)}
        <p>{!finished ? '第一次点击只来了「还」。第二批会连着来两个字。' :
          mode === '更新函数' ? '三个字都在。每次更新都接着上一次的结果写。' :
          mode === '覆盖' ? '每个字都替换了之前的内容，最后只剩「货」。' :
          '同一批里的 text 一直是「' + (step === 1 ? '' : '还') + '」，最后一次写入盖掉了「有」。'}</p>
      </>}
    </div>
  </>
}

export function Chunks({ onTry }: Props) {
  const [batch, setBatch] = useState<Batch>(batches[0])
  return <>
    <ScenarioSwitch label="到达方式" choices={batches} value={batch} onChange={setBatch}/>
    <Queue key={batch} batch={batch} onTry={onTry}/>
  </>
}

const breakpoints = ['收到「你好」', '收到「青」', '收到「梧」', '正常结束'] as const

export function Stream({ onTry }: Props) {
  const [place, select] = useState<typeof breakpoints[number]>('收到「梧」')
  const [step, setStep] = useState(1)
  const stop = breakpoints.indexOf(place)
  const ended = step === 2
  const result = streamAt(step === 0 ? -1 : stop, ended && stop < 3)
  function change(index: number) {
    if (index === 2) onTry()
    setStep(index)
  }
  return <>
    <ScenarioSwitch label="断开时机" choices={breakpoints} value={place} onChange={item => { select(item); change(1) }}/>
    <div className="chat">
      <span className="you">{greeting}</span>
      <span className="reply"><Cat/><span>{result.moment.text || '等待回复…'}</span></span>
      <small>{result.status} · {result.moment.done ? '已收到' : '未收到'} [DONE]</small>
    </div>
    <ExecutionTimeline steps={['提问', '接收', '追问']} index={step} change={change}/>
    {!ended ? <button className="primary" onClick={() => change(2)}>
      {stop < 3 ? <><Unplug size={16}/>断开并追问</> : <>正常结束并追问 <ArrowRight size={16}/></>}
    </button> : <div className="log" role="status">
      <strong>下一轮实际发送 {result.messages.length} 条消息</strong>
      {result.messages.map((m, i) => <code key={m}>{i === 1 ? 'assistant' : 'user'} {m}</code>)}
      <p>{result.committed ? '结束标记到了。上一轮问答和新问题会一起发出。' :
        '这轮问答还没有提交，下一次请求里只剩新问题，模型看不到代号。'}</p>
    </div>}
    <details><summary>查看最后收到的 SSE 事件</summary>
      <pre>{result.moment.events.join('\n') || '还没有完整事件'}</pre>
    </details>
  </>
}

const cuts = ['提交前停止', '回执丢失', '正常保存'] as const

export function Receipt({ onTry }: Props) {
  const [cut, setCut] = useState<typeof cuts[number]>(cuts[0])
  const [step, setStep] = useState(0)
  const [seen, setSeen] = useState<Array<typeof cuts[number]>>([])
  const [prediction, predict] = useState('')
  const sample = sessionRun({ ...sdkDefaults, finish: cut, stage: step === 0 ? 0 : 3, refreshed: step === 2 })
  function change(next: number) {
    setStep(next)
    if (next > 0) onTry()
    if (next === 2 && !seen.includes(cut)) setSeen([...seen, cut])
  }
  return <>
    <ScenarioSwitch label="断点" choices={cuts} value={cut} onChange={item => { setCut(item); change(0); predict('') }}/>
    <div className="chat">
      <span className="reply"><Cat/><span>{sample.reload ?? 'A 的答复'}</span></span>
      <small>{step === 0 ? '气泡显示完整 · v4' : step === 2 ? '已从服务端重新读取' : sample.receipt ? '已收到保存回执 · v5' : '没有收到保存确认'}</small>
    </div>
    {step === 0 && <div>
      <small>先猜一下，刷新后这条答复还在吗？</small>
      <div className="predict">{['还在', '不在', '不能确定'].map(answer =>
        <button key={answer} aria-pressed={prediction === answer} onClick={() => predict(answer)}>{answer}</button>)}</div>
    </div>}
    {step < 2 ? <button className="primary" onClick={() => change(step + 1)}>
      {step === 1 ? <><RefreshCw size={16}/>刷新历史</> : cut === '正常保存' ? '完成保存' : <><Unplug size={16}/>在这里断开</>}
    </button> : <div className="log" role="status">
      {prediction && <small>你猜「{prediction}」 · {prediction === (sample.committed ? '还在' : '不在') ? '和记录一致' : '再对照下面的记录'}</small>}
      <p>{sample.committed ? sample.receipt ? '写入和确认都成功了。' : '回执在路上丢了，但 A 的答复已经写进 v5，不能直接再发一遍。' : '停在写入之前，服务端还是 v4，只有原有历史。'}</p>
    </div>}
    {seen.length > 0 && <div className="comparison"><small>每次从 v4 开始 · 已对照 {seen.length} 种情况</small>
      {seen.map(finish => {
        const run = sessionRun({ ...sdkDefaults, finish, refreshed: true })
        return <div key={finish}><b>{finish}</b><span>{run.receipt ? '收到回执' : '无回执'}</span><span>{run.reload}</span></div>
      })}
      {seen.length === 1 && <small>保留这条记录，换个断点再试。</small>}
    </div>}
  </>
}

const order = ['A 先提交', 'B 先提交'] as const
export function Conflict({ onTry }: Props) {
  const [first, setFirst] = useState<typeof order[number]>(order[0])
  const [lock, setLock] = useState(true)
  const [step, setStep] = useState(0)
  const result = sessionRun({ ...sdkDefaults, finish: first, lock, stage: step === 0 ? 0 : 3, refreshed: step === 2 })
  function change(value: number) {
    setStep(value)
    if (value) onTry()
  }
  return <>
    <div className="between">
      <ScenarioSwitch label="提交顺序" choices={order} value={first} onChange={item => { setFirst(item); change(0) }}/>
      <label className="toggle"><input type="checkbox" checked={lock} onChange={e => { setLock(e.target.checked); change(0) }}/>检查版本</label>
    </div>
    <div className="tabs">
      {['A', 'B'].map(tab => <section key={tab}><small>标签页 {tab} · 从 v4 编辑</small><b>{tab} 的答复</b></section>)}
    </div>
    <DataInspector items={[['A 的结果', step ? result.a : '等待 · v4'], ['B 的结果', result.b], ['服务端 v' + result.revision, result.saved]]}/>
    {step < 2 && <button className="primary" onClick={() => change(step + 1)}>
      {step ? <><RefreshCw size={16}/>重新加载会话</> : '提交两份答复'}
    </button>}
    {step > 0 && <div className="log" role="status">
      {step === 2 && <strong>两页重新读取 · {result.reload}</strong>}
      <p>{result.overwritten ? '两个窗口都收到了确认，后提交的答复却覆盖了先提交的。两页都从 v4 算出了 v5。' :
        '后提交的页面收到了 stale_chat。它带的 v4 已经过期，服务端保留了先提交的答复。'}</p>
      {step === 2 && <p>保留本地草稿，先让用户核对新历史，再决定是否继续提交。</p>}
    </div>}
  </>
}
