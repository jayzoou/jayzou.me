import { useChat } from '@ai-sdk/react'
import { generateId } from 'ai'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Send, Square } from 'lucide-react'
import type { LessonNode } from '../../../shared/ai/lesson'
import { maxTurns, type TutorThread, type Transcript } from '../../lib/ai/lessonSession'
import { experimentLabel, type LessonExperiment, excerpt, recordSchema, selectRecall, type LessonRecord } from '../../../shared/ai/lessonHistory'
import { contractVersion, type PortfolioMessage } from '../../../shared/ai/contracts'
import { ChatRequestError, createSingleTurnTransport, messageSchemas } from '../../lib/ai/client'
import StreamingMarkdown from '../chat/StreamingMarkdown'
import styles from './Panorama.module.css'

type TutorMessage = PortfolioMessage & { metadata?: { origin?: string; ragRecord?: LessonRecord } }

function restore(thread?: Transcript): TutorMessage[] {
  return (thread?.records ?? []).flatMap(({ turn: t, mac }): TutorMessage[] => {
    const source = t.technical ? t.location.split('/').pop()?.replace(' ', ' · ').replace('#', ' · L') : ''
    const origin = [t.technical ? t.title : t.location, source, experimentLabel(t.experiment, t.path)].filter(Boolean).join(' · ')
    return [
      { role: 'user', id: mac + '-q', metadata: { contractVersion, origin }, parts: [{ type: 'text', text: t.question }] },
      { role: 'assistant', id: mac + '-a', parts: [{ type: 'text', text: t.answer }] },
    ]
  })
}

export default function LessonTutor({ helpPath, path, node, technical, step, line, experiment, thread, remember, mode, setLocal }: TutorThread & {
  helpPath: string; path: string; node: LessonNode; technical: boolean; step: number; line?: number; experiment: LessonExperiment
}) {
  const [id, setId] = useState(() => thread?.id ?? generateId())
  const [transport] = useState(() => createSingleTurnTransport(helpPath))
  const restored = useMemo(() => restore(thread), [thread])
  const [visible, setVisible] = useState(16)
  const [expired, setExpired] = useState(false)
  const [review, setReview] = useState(false)
  const { messages, status, sendMessage, stop, error, clearError, setMessages } = useChat<TutorMessage>({
    id, messages: restored, transport, ...messageSchemas,
    onFinish(result) {
      if (result.isAbort || result.isError || result.isDisconnect || result.finishReason !== 'stop') {
        setMessages(restored)
        return
      }
      const record = recordSchema.safeParse(result.message.metadata?.ragRecord)
      if (record.success) {
        const prior = thread?.records ?? []
        if (prior.length && record.data.turn.round !== prior.at(-1)!.turn.round + 1) {
          setExpired(true)
          setMessages(result.messages.slice(-2))
          remember({ id, records: [record.data] })
        } else remember({ id, records: [...prior, record.data].slice(-maxTurns) })
      }
    },
  })
  const [draft, setDraft] = useState('')
  const [stopped, setStopped] = useState(false)
  const busy = status === 'submitted' || status === 'streaming'
  const input = useRef<HTMLInputElement>(null)
  const log = useRef<HTMLDivElement>(null)
  const follow = useRef(true)
  const [last, setLast] = useState<{ scope: string; text: string }>()
  const scope = JSON.stringify([node.id, step, line, technical, experiment])
  const title = technical ? node.name : node.label
  const source = technical ? node.steps[step].file.split('/').pop() + (line ? ' · L' + line : ' · ' + node.steps[step].label) : ''
  const origin = [title, source, experimentLabel(experiment, path)].filter(Boolean).join(' · ')
  useEffect(() => {
    if (line !== undefined || !thread) input.current?.focus({ preventScroll: true })
  }, [line, thread])
  // Cancel replies to the previous selection without remounting the input or losing a draft.
  useEffect(() => () => { void stop() }, [scope, stop])
  useEffect(() => {
    const el = log.current
    if (follow.current && el) el.scrollTop = el.scrollHeight
  }, [messages])
  const ask = (text: string) => {
    if (!text.trim() || busy) return
    setLast({ scope, text: text.trim() })
    follow.current = true
    clearError()
    setDraft('')
    setStopped(false)
    void sendMessage({ text: text.trim(), metadata: { contractVersion, origin } },
      { body: { recall: selectRecall(thread?.records ?? [], text, node.id), lesson: { node: node.id, technical, step, line, experiment } } })
  }
  return <div className={styles.chat}>
    <div className={styles.between}>
      <small className={styles.current}>正在看 · {origin}</small>
      {messages.length > 0 && <button disabled={busy} title="清除当前学习记录，开始新对话" onClick={() => {
        remember()
        setExpired(false)
        setReview(false)
        setVisible(16)
        setId(generateId())
        setDraft('')
        setStopped(false)
        setLast(undefined)
        input.current?.focus()
      }}>新对话</button>}
    </div>
    {expired && <small role="status">旧记录已无法校验，已从本轮重新开始。</small>}
    {thread && <div className={styles.review}>
      <button aria-expanded={review} onClick={() => setReview(!review)}>学习回顾 · {thread.records.length} 轮</button>
      {review && <div>
        <small>点一条记录，接着问。新对话会清除本机记录。</small>
        {thread.records.slice().reverse().map(({ turn, mac }) =>
          <button key={mac} disabled={busy} onClick={() => {
            setReview(false)
            setDraft('接着第 ' + turn.round + ' 轮，')
            input.current?.focus()
          }}>
            <small>第 {turn.round} 轮 · {turn.title} · {experimentLabel(turn.experiment, turn.path)}</small>
            <span>{excerpt(turn.question, '', 64)}</span>
            <small>{excerpt(turn.answer, turn.question, 90)}</small>
          </button>)}
      </div>}
    </div>}
    <div className={styles.log} ref={log} role="log" aria-label="阿橘的回答" onScroll={event => {
      const el = event.currentTarget
      follow.current = el.scrollTop + el.clientHeight >= el.scrollHeight - 24
    }}>
      {messages.length > visible && <button onClick={() => {
        follow.current = false
        setVisible(n => n + 16)
      }}>查看更早的对话</button>}
      {messages.slice(-visible).map(m => <div data-user={m.role === 'user'} key={m.id}>
        {m.role === 'user' && <small className={styles.origin}>{m.metadata?.origin}</small>}
        {m.parts.map((part, i) => part.type === 'text' && (m.role === 'user' ? <span key={i}>{part.text}</span>
          : <StreamingMarkdown key={i} text={part.text} />))}
      </div>)}
    </div>
    {status === 'submitted' && <span role="status">阿橘正在看这一步…</span>}
    {(error || stopped) && last?.scope === scope && <div role="status">{stopped ? '已停止回复。'
      : error instanceof ChatRequestError && error.issue.kind === 'limited' ? '提问太快了，请稍后重试。' : '连接中断，可先看作者提示。'}
      <button onClick={() => ask(last.text)}>重试</button></div>}
    {!messages.length && <div className={styles.row}>
      <button onClick={() => ask(line ? '这行做了什么？结合上下文说说为什么要这样写。' : '换个例子解释这一步。')}>{line ? '解释第 ' + line + ' 行' : '换个例子'}</button>
      <button onClick={() => ask('举个反例，哪里容易出错？')}>再举个反例</button>
    </div>}
    <form onSubmit={e => { e.preventDefault(); ask(draft) }}>
      <input ref={input} value={draft} maxLength={600} aria-label="向阿橘提问" placeholder={line ? '追问第 ' + line + ' 行…' : '问问「' + node.label + '」…'} onChange={e => setDraft(e.target.value)}/>
      {busy ? <button type="button" aria-label="停止回复" onClick={() => { setStopped(true); void stop() }}><Square size={16}/></button>
        : <button type="submit" aria-label="发送问题" disabled={!draft.trim()}><Send size={16}/></button>}
    </form>
    <div className={styles.memory}>
      {mode === 'private' ? <small>隐私模式 · 本次对话仅在当前页面保留</small>
        : <label><input type="checkbox" checked={mode === 'local'} disabled={busy}
          onChange={event => setLocal(event.target.checked)}/>在本机保存学习记录</label>}
      {mode === 'unavailable' && <small role="status">本机存储不可用，记录可能无法恢复或清除。</small>}
      <small>{mode === 'local' ? '最多保存 200 轮。取消勾选会清除本机记录。' : ''}提问时会参考近期问答和相关历史摘要。</small>
    </div>
  </div>
}
