import { useEffect, useRef, useState } from 'react'
import { ArrowUp, Square } from 'lucide-react'
import { Lab } from './Lesson'
import { SourceGuide } from './SourceGuide'
import type { Selection, Topic } from './guide'
import './chat.css'

const examples = [
  { prompt: '汽水还有吗？', chunks: ['我查了', '小店的库存，', '阿橘汽水', '还剩 8 罐。', '每罐 12 元，', '想买几罐？'] },
  { prompt: '三罐多少钱？', chunks: ['三罐', '阿橘汽水，', '每罐 12 元，', '一共 36 元。', '满三罐', '还免运费。'] },
  { prompt: '查一下拿铁', chunks: ['暂时没能', '查到拿铁的库存。', '可以稍后', '再试一次。'] },
] as const

type Turn = {
  id: number
  question: string
  sample: typeof examples[number]
  received: number
  stopped: boolean
}

function stage(turn?: Turn) {
  if (!turn || turn.stopped || turn.received === turn.sample.chunks.length) return 'ready'
  return turn.received ? 'streaming' : 'submitted'
}

function receive(history: Turn[], id: number) {
  const last = history.at(-1)
  if (!last || last.id !== id || last.stopped || last.received >= last.sample.chunks.length) return history
  return [...history.slice(0, -1), { ...last, received: last.received + 1 }]
}

function useLocalChat() {
  const [turns, setTurns] = useState<Turn[]>([])
  const current = turns.at(-1)
  const status = stage(current)
  const busy = status !== 'ready'
  const next = useRef(1)
  const [discarded, setDiscarded] = useState<number>()

  useEffect(() => {
    if (!busy || !current) return
    const timer = window.setTimeout(() => {
      setTurns(history => receive(history, current.id))
    }, current.received ? 650 : 1200)
    return () => clearTimeout(timer)
  }, [busy, current])

  function send(question: string) {
    if (busy || !question.trim()) return
    const sample = /拿铁/.test(question) ? examples[2] : /三|3|钱|价格/.test(question) ? examples[1] : examples[0]
    const turn = { id: next.current++, question: question.trim(), sample, received: 0, stopped: false }
    setDiscarded(undefined)
    setTurns(history => [...history.slice(-2), turn])
  }

  function stop() {
    if (!busy) return
    setDiscarded(undefined)
    setTurns(history => history.map(t => t.id === current?.id ? { ...t, stopped: true } : t))
  }

  const stopped = turns.slice().reverse().find(turn => turn.stopped)
  function replayLate() {
    if (!stopped) return
    const result = receive(turns, stopped.id)
    if (result === turns) setDiscarded(stopped.id)
    else setTurns(result)
  }

  return { turns, current, status, busy, send, stop, stopped, replayLate, discarded }
}

type Inspect = (topic: Topic) => void

function Room({ room, active, inspect }: { room: string; active: boolean; inspect: Inspect }) {
  const [draft, setDraft] = useState('')
  const { turns, current, busy, status, send, stop, stopped, replayLate, discarded } = useLocalChat()
  const input = useRef<HTMLInputElement>(null)
  const failed = current?.sample === examples[2]
  const waiting = status === 'submitted'
  const reply = current?.sample.chunks.slice(0, current.received).join('')
  const label = waiting ? '取消等待' : busy ? '停止生成' : '发送'

  function cancel() {
    stop()
    inspect('stop')
  }

  return <div className="rv-room" hidden={!active}>
    <div className="rv-conversation">
      {turns.length > 1 && <details className="rv-history">
        <summary>回看本会话的上 {turns.length - 1} 轮</summary>
        {turns.slice(0, -1).map(turn => <div className="rv-transcript" key={turn.id}>
          <button className="rv-question" onClick={() => inspect('question')}>{turn.question}</button>
          <button className="rv-answer" onClick={() => inspect('reply')}>{turn.sample.chunks.slice(0, turn.received).join('')}{turn.stopped && '（已停止）'}</button>
        </div>)}
      </details>}
      <div className="rv-transcript">
        {current && <button className="rv-question" onClick={() => inspect('question')}>
          {current.question}
        </button>}
        <small>阿橘 · 会话 {room}</small>
        {current && current.received > 0 &&
          <button className="rv-tool" onClick={() => inspect('tool')}>
            查库存 · {failed ? '拿铁查询超时' : '阿橘汽水 × 8 罐'}
          </button>}
        <button className="rv-answer" aria-live="polite" aria-busy={busy} onClick={() => inspect('reply')}>
          {reply ?? '欢迎光临！想查库存，还是算算三罐多少钱？'}
          {waiting && '正在等第一段回复…'}
          {current?.stopped && <small>{current.received ? '已停止，保留收到的文字。' : '已取消等待。'}</small>}
        </button>
        {current?.stopped && <button className="rv-link" onClick={() => {
          send(current.question)
          inspect('retry')
        }}>重新生成</button>}
      </div>
      <div className="rv-options">{examples.map(({ prompt }) =>
        <button key={prompt} onClick={() => { setDraft(prompt); input.current?.focus() }}>{prompt}</button>)}</div>
      <form className="rv-composer" onSubmit={e => {
        e.preventDefault()
        if (busy || !draft.trim()) return
        send(draft)
        setDraft('')
        inspect('send')
      }}>
        <input aria-label="给阿橘的练习消息" ref={input} maxLength={160}
          value={draft}
          placeholder={busy ? '可先写下一条' : '问问阿橘…'}
          onFocus={() => inspect('draft')} onClick={() => inspect('draft')}
          onChange={e => setDraft(e.target.value)}
        />
        {busy ? <button key="stop" type="button" onClick={cancel}><Square size={14} fill="currentColor"/>{label}</button> :
          <button key="send" type="submit" disabled={!draft.trim()} className="rv-primary"><ArrowUp size={17}/>{label}</button>}
      </form>
      <div className="rv-row rv-status" role="status">
        <button onClick={() => inspect('status')}><code>status · {status}</code></button>
        <button onClick={() => inspect('stream')}>{current ? '收到 ' + current.received + ' / ' + current.sample.chunks.length + ' 段' : '尚未发送'}</button>
      </div>
    </div>
    <div className="rv-extra rv-diagnostics">
      <b>把这一轮拆开</b>
      <div className="rv-trace">
        <span>事件</span><div>{current ? '提交给会话 ' + room + ' 的第 ' + current.id + ' 轮' : '点发送后建立一轮对话'}</div>
        <span>草稿</span><div>{draft ? '有未发送的输入，仍属于 ' + room : '空'}</div>
        <span>工具</span><div>{!current?.received ? '没有结果' : failed ? '查询失败，页面仍可显示说明' : '库存结果 → 一张卡片'}</div>
        <span>清理</span><div>{busy ? '定时器等待下一段' : current?.stopped ? '停止后不再追加文字' : '没有待处理的片段'}</div>
      </div>
      {stopped && <div className="rv-row">
        <button onClick={() => { replayLate(); inspect('late') }}>模拟第 {stopped.id} 轮迟到一段</button>
        <small role="status">{discarded && '第 ' + discarded + ' 轮的片段被丢弃，消息保持原样。'}</small>
      </div>}
    </div>
  </div>
}

export function Chat() {
  const [active, select] = useState('A')
  const [selection, setSelection] = useState<Selection>({ topic: 'draft', mode: 'practice', step: 0 })
  const inspect: Inspect = topic => setSelection(current => ({ ...current, topic, step: 0 }))
  const rooms = ['A', 'B']
  return <Lab title="阿橘的 AI 客服">
    <div className="rv-agent" data-topic={selection.topic}>
      <div className="rv-row rv-rooms">
        <div className="rv-options">{rooms.map(room =>
          <button key={room} aria-pressed={room === active} onClick={() => { select(room); inspect('room') }}>会话 {room}</button>)}</div>
        <small>本地样本 · 不请求模型</small>
      </div>
      {rooms.map(room =>
        <Room key={room} room={room} active={room === active} inspect={inspect}/>
      )}
      <SourceGuide selection={selection} choose={setSelection}/>
    </div>
    <small>每个会话保留最近三轮。切换后另一边会继续接收，离开本页即清空。</small>
  </Lab>
}
