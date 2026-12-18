import { useEffect, useState, type ReactNode } from 'react'
import { Can } from '../vue/Can'
import type { Sample } from '../click/record'
import { Lab } from './Lesson'

function Trial({ children, reset }: { children: ReactNode; reset: () => void }) {
  const [n, setN] = useState(1)
  const [added, setAdded] = useState(1)
  const [guess, setGuess] = useState<number>()
  const [fixed, setFixed] = useState(false)
  const [samples, setSamples] = useState<Sample[]>()
  const [failed, setFailed] = useState(false)
  const [step, setStep] = useState(3)
  const [separate, setSeparate] = useState(1)

  useEffect(() => {
    if (guess === undefined) return
    let active = true
    import('../click/record').then(async ({ record }) => {
      if (!active) return
      const result = await record(1, 1, 3, false)
      if (active) setSamples(result)
    }).catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [guess])

  function run(answer: number) {
    setGuess(answer)
    for (let i = 0; i < 3; i++) {
      setN(n + 1)
      setAdded(x => x + 1)
    }
  }

  const sample = samples?.[step]
  const result = fixed ? added : n
  return <section className="rv-lab rv-batch" aria-label="一次连加三罐" data-write={fixed ? 'add' : 'replace'} data-knowledge-exclude="">
    <div className="rv-soda">
      <Can/>
      <div><strong>一罐起步，再加三罐</strong><small>阿橘汽水 · ¥12 / 罐</small></div>
      <div className="rv-total">React 小计<b>{guess === undefined ? '¥ ?' : '¥' + result * 12}</b></div>
    </div>
    {children}
    <div className="rv-counts" aria-live="polite">
      <span>Vue <b>{samples ? samples.at(-1)?.dom : guess === undefined ? 4 : failed ? '—' : '…'} 罐</b></span>
      <span>React <b>{guess === undefined ? '?' : result} 罐</b></span>
    </div>
    {failed && <small role="alert">Vue 未能加载。重置后可重试，正文保留了两个结果。</small>}
    {guess === undefined ? <div className="rv-row"><b>React 最后有几罐？</b>
      <div className="rv-options">{[2, 3, 4].map(value => <button key={value} onClick={() => run(value)}>{value} 罐</button>)}</div>
      <button className="rv-link" onClick={() => run(0)}>直接揭晓</button>
    </div> : <>
      <div className="rv-tip" role="status">{fixed ? '每个 x 都接着上一项的结果加一。三次更新得到 4 罐，和 Vue 一样。' :
        (guess === 2 ? '猜对了！' : guess ? '你猜了 ' + guess + ' 罐。' : '') + '这次点击里，n 始终是 1。三次都要求把数量设成 2。'}</div>
      <div className="rv-row"><button onClick={reset} className="rv-link">重新猜一次</button>
        <button className="rv-primary" onClick={() => setFixed(!fixed)}>{fixed ? '对照原写法' : '换成更新函数'}</button></div>
      <div className="rv-extra">
        <b>拆开这一次点击</b>
        <label>第 {step} 次写入<input type="range" min={1} max={3} value={step} onChange={e => setStep(e.target.valueAsNumber)} /></label>
        <div className="rv-trace" aria-live="polite">
          <span>Vue 实测</span><div>{sample ? '数据 ' + sample.state + '，DOM ' + sample.dom + '。三行都执行完，等 nextTick 后 DOM 才是 ' + samples?.at(-1)?.dom : failed ? '未加载' : '正在读取'}</div>
          <span>React 推演</span><div>{fixed ? '取队列中的 x = ' + step + '，加一得到 ' + (step + 1) : '读到 n = 1，设成 2'}。点击函数里的 n 仍为 1。</div>
        </div>
        <div className="rv-row"><button onClick={() => setSeparate(separate === 4 ? 1 : separate + 1)}>{separate === 4 ? '回到 1 罐' : '单独点一次 +1'}</button>
          <span>独立点击 {separate - 1} 次 · {separate} 罐</span></div>
      </div>
    </>}
  </section>
}

export function Batch({ children }: { children: ReactNode }) {
  const [id, setId] = useState(0)
  return <Trial key={id} reset={() => setId(id + 1)}>{children}</Trial>
}

const parts = ['还', '有', '货']
export function Chunks() {
  const [method, setMethod] = useState<'replace' | 'append'>()
  const [text, setText] = useState('')
  const [appended, setAppended] = useState('')
  const [stop, setStop] = useState(false)
  const length = stop ? 2 : 3
  const result = method === 'append' ? appended : text
  function run(choice: 'replace' | 'append') {
    setMethod(choice)
    // Run both queues once with the same empty starting snapshot.
    if (method) return
    for (const part of parts.slice(0, length)) {
      setText(text + part)
      setAppended(t => t + part)
    }
  }
  return <Lab title="为什么回复只剩一个「货」？">
    <div className="rv-row rv-stream"><div className="rv-parts">{parts.map((part, i) =>
      <b key={part} data-skipped={i >= length}>{part}</b>)}</div><span>→</span>
      <output className="rv-bubble" aria-label="回复气泡">{result || '等待追加'}</output></div>
    <div className="rv-options rv-code-options">
      <button aria-pressed={method === 'replace'} onClick={() => run('replace')}>setText(text + part)</button>
      <button aria-pressed={method === 'append'} onClick={() => run('append')}>setText(t =&gt; t + part)</button>
    </div>
    <div className="rv-tip" role="status">{method === 'append' ? '接住了！每次都用队列里最新的文字，最后得到「' + result + '」。' :
      method === 'replace' ? '每次拿到的 text 都是空字符串，后一段盖掉了前一段。' : '同一个回调拿到三段文字。选一行放进循环里，看看气泡会留下什么。'}</div>
    <label className="rv-check"><input type="checkbox" checked={stop} onChange={e => {
      setStop(e.target.checked)
      setMethod(undefined)
      setText('')
      setAppended('')
    }}/>第二段后停止，再选一次写法</label>
    <div className="rv-extra">队列推演 {method ? parts.slice(0, length).map((p, i) =>
      method === 'append' ? parts.slice(0, i + 1).join('') : p).join(' → ') : '请选择一种写法'}</div>
  </Lab>
}

function Message({ id, onRetry, children }: { id: string; onRetry?: (id: string) => void; children: ReactNode }) {
  return <div className="rv-row rv-message"><span>{children}</span>
    {onRetry && <button onClick={() => onRetry(id)}>重试 {id}</button>}
  </div>
}

export function Messages() {
  const [retry, setRetry] = useState<string>()
  const [enabled, enable] = useState(true)
  return <Lab title="只给阿橘的消息加重试按钮">
    <label className="rv-check"><input type="checkbox" checked={enabled} onChange={e => {
      enable(e.target.checked)
      setRetry(undefined)
    }}/>允许重试助手回复</label>
    <Message id="m1">我 · 汽水还有吗？</Message>
    <Message id="m2" onRetry={enabled ? setRetry : undefined}>阿橘 · 还有 8 罐。</Message>
    <Message id="m3" onRetry={enabled ? setRetry : undefined}>阿橘 · 要几罐？</Message>
    <div className="rv-tip" role="status">{retry ? '父组件收到了 onRetry("' + retry + '")，可以据此定位对应的回复。' :
      enabled ? '点一条回复的重试按钮，看看父组件收到了什么。' : '父组件没传 onRetry，两条回复都不再渲染按钮。'}</div>
  </Lab>
}

const statuses = ['ready', 'submitted', 'streaming', 'error'] as const
type Status = typeof statuses[number]
const phase = { ready: 'SDK 空闲', submitted: '已提交，正在等回复', streaming: '正在接收回复', error: '请求出错' }

export function SendButton() {
  const [status, select] = useState<Status>('ready')
  const [pending, setPending] = useState(true)
  const [split, setSplit] = useState(false)
  const busy = pending || status === 'submitted' || status === 'streaming'
  const label = status === 'streaming' ? '停止生成' : busy && split ? '取消等待' : busy ? '停止生成' : '发送'
  return <Lab title="首页的发送按钮">
    <small>ChatWorkspace.tsx · 用条件推演按钮名称</small>
    <div className="rv-options rv-phases" role="group" aria-label="请求阶段">{statuses.map(s =>
      <button key={s} aria-pressed={s === status} onClick={() => select(s)}>{s}</button>)}</div>
    <label className="rv-check"><input type="checkbox" checked={pending} onChange={e => setPending(e.target.checked)}/>本地还有待处理的问题（session.pending）</label>
    <div className="rv-row rv-stream" aria-live="polite"><code>busy = {String(busy)}</code><b className="rv-bubble">{label}</b></div>
    <div className="rv-row"><span>{split ? '练习 · 优先检查 streaming' : '首页 · 只看 busy'}</span>
      <button onClick={() => setSplit(!split)}>{split ? '还原首页写法' : '区分等待与生成'}</button></div>
    <div className="rv-tip" role="status">{phase[status]}。{status === 'streaming' ? '已经有内容传来，两种写法都显示「停止生成」。' :
      status === 'submitted' ? '请求本身就让 busy 为真，取消勾选也不会变成「发送」。' :
      pending ? '本地还有待处理的问题，单凭 pending 就让 busy 为真。试试取消勾选。' :
      '三项都为假。能否发送，还要检查草稿和页面是否已就绪。'}</div>
    <div className="rv-extra">代入上方三个条件，busy = {String(pending)} || {String(status === 'submitted')} || {String(status === 'streaming')}。只要其中一个为真，结果就为真。</div>
  </Lab>
}
