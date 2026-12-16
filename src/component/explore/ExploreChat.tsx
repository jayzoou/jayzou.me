import ShareLink from './ShareLink'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useChat } from '@ai-sdk/react'
import type { ExploreMessage } from '../../../shared/ai/contracts'
import type { Feature } from '../../../shared/explore/features'
import type { ExploreContext } from '../../../shared/explore/context'
import { catFrame, curveFrame, describeChanges } from '../../../shared/explore/facts'
import { ChatRequestError, createChatTransport, messageSchemas } from '../../lib/ai/client'
import type { ChatIssue } from '../../lib/ai/chatSession'
import type { Experiment } from '../../lib/explore/experiment'
import StreamingMarkdown from '../chat/StreamingMarkdown'
import ReplyStatus from '../chat/ReplyStatus'
import { proposalSchema } from '../../../shared/explore/proposal'
import AgentCard from './AgentCard'
import styles from './Explore.module.css'

export default function ExploreChat({ feature, experiment, target, mode, openExperiment, spot, visible, guide }: {
  guide: (goal: string) => void
  feature: Feature; experiment: Experiment; target: ExploreContext['target']; mode: ExploreContext['mode']
  openExperiment: () => void; spot: { x: number; y: number }; visible: boolean
}) {
  const state = useSyncExternalStore(experiment.subscribe, experiment.snapshot)
  const { revision, operation, previous, values, compare } = state
  const changes = describeChanges(feature, experiment.initial, values)
  const last = describeChanges(feature, previous, values)
  const context = useMemo<ExploreContext>(() => ({
    feature: feature.id, version: feature.version, target, mode, revision, operation, previous, values, compare,
    spot: feature.id === 'interactive-cat' ? spot : undefined,
  }), [feature, target, mode, revision, operation, previous, values, compare, spot])
  const effect = context.spot
    ? '转头 ' + catFrame(context.spot, compare, values).pose.rotDeg.toFixed(1) + '°'
    : '控制点 ' + [curveFrame(values).a, curveFrame(values).b].map(p => '(' + Math.round(p.x) + ', ' + Math.round(p.y) + ')').join('、')
  const transport = useMemo(() => createChatTransport<ExploreMessage>(), [])
  const [draft, setDraft] = useState('')
  const [issue, setIssue] = useState<ChatIssue>()
  const [sent, setSent] = useState<typeof context>()
  const [labels, setLabels] = useState<string[]>([])
  const log = useRef<HTMLDivElement>(null)
  const follow = useRef(true)
  const { messages, setMessages, sendMessage, regenerate, stop, status } = useChat<ExploreMessage>({
    transport, throttle: 50, messageMetadataSchema: messageSchemas.metadataSchema,
    dataPartSchemas: { proposal: proposalSchema },
    onError(error) { setIssue(error instanceof ChatRequestError ? error.issue : { kind: 'interrupted' }) },
    onFinish(result) {
      if (result.isAbort) setIssue({ kind: 'stopped' })
      else if (result.isDisconnect || result.isError || ['length', 'error', 'interrupted'].includes(result.finishReason ?? ''))
        setIssue(current => current ?? { kind: 'interrupted' })
    },
  })
  const busy = status === 'submitted' || status === 'streaming'
  useEffect(() => () => { void stop() }, [stop])
  useEffect(() => {
    if (visible && follow.current && log.current) log.current.scrollTop = log.current.scrollHeight
  }, [visible, messages, issue])
  const outcome = useRef<string | undefined>(undefined)
  function ask(text: string) {
    if (!text.trim() || busy) return
    if (/导览|带我|探索路线|参观|重点看|先.+再.+(?:然后|反向|拉长|图谱|文章|控制点)/.test(text)) {
      guide(text.trim().slice(0, 300))
      return
    }
    if (proposal && latest) {
      const summary = outcome.current ?? '这份演示方案没有执行。'
      setMessages(items => items.map(item => item.id === latest.id
        ? { ...item, parts: [{ type: 'text', text: summary }] } : item))
    }
    outcome.current = undefined
    setSent(context)
    setLabels(items => [...items, effect + ' · ' + (changes || '原版参数')])
    setIssue(undefined)
    follow.current = true
    void sendMessage({ text: text.trim() }, { body: { agent: true, explore: context } })
  }
  const stale = sent && JSON.stringify(sent) !== JSON.stringify(context)
  const latest = messages.at(-1)
  const proposals = latest?.role === 'assistant' ? latest.parts.filter(part => part.type === 'data-proposal') : []
  const proposal = proposals.length === 1 && !busy && !issue ? proposals[0]?.data : undefined
  let index = 0
  return <section className={styles.assistant} aria-label="Jay 的拆解助手">
    <div className={styles.row}><strong>Jay 的助手</strong>
      <small>{messages.some(m => m.metadata?.simulated) && '演示模式 · '}{target} · {mode}</small></div>
    <div className={styles.snapshot}>
      <div>{changes || '原版参数'}</div>
      <small>{effect}{compare && ' · 对比中'}</small>
      {last && last !== changes && <div>最近变化 · {last}</div>}
    </div>
    {messages.length > 0 ? <div className={styles.log} role="log" ref={log} onScroll={event => {
      const el = event.currentTarget
      follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 32
    }}>
      {messages.map(message => {
        const text = message.parts.flatMap(part => part.type === 'text' ? [part.text] : []).join('')
        return message.role === 'user'
          ? <div className={styles.question} key={message.id}><small>{labels[index++]}</small><div>{text}</div></div>
          : <div key={message.id}><StreamingMarkdown text={text} /></div>
      })}
      {busy && <small role="status">正在回复…</small>}
    </div> : <small>提问时会发送本次拆解的参数、对比状态和实验输入。这里的追问独立于首页对话。</small>}
    {proposal && sent && <AgentCard key={latest?.id} proposal={proposal} experiment={experiment}
      sent={sent} current={context} openExperiment={openExperiment} record={summary => { outcome.current = summary }} />}
    {stale && !proposal && <small>实验上下文已更新，之前的讲解对应提问时的状态。</small>}
    {issue && !busy && <ReplyStatus issue={issue} onRetry={() => {
      setIssue(undefined)
      follow.current = true
      void regenerate({ body: { agent: true, explore: sent } })
    }} />}
    {!busy && <div className={styles.suggestions}>
      <button type="button" onClick={() => ask(revision ? '刚才的调整改变了什么？为什么？' : feature.question)}>{revision ? '解释刚才的变化' : '讲讲运行原理'}</button>
      <button type="button" onClick={() => ask('结合源码解释关键计算，给我一个可验证的小实验。')}>结合源码讲</button>
      <button type="button" disabled={!!draft} onClick={() => setDraft(feature.id === 'interactive-cat'
        ? '把转头幅度调到 15°，和原版对比' : '改成横向，起点控制距离调到 75%，和原版对比')}>试试演示</button>
    </div>}
    <form onSubmit={event => { event.preventDefault(); if (!busy && draft.trim()) { ask(draft); setDraft('') } }}>
      <textarea rows={2} value={draft} maxLength={1000} placeholder="问原理，或说「撤销上一步」…" aria-label="询问当前拆解"
        onChange={event => setDraft(event.target.value)} onKeyDown={event => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault()
            event.currentTarget.form?.requestSubmit()
          }
        }} />
      {busy ? <button key="stop" type="button" onClick={() => void stop()}>停止</button>
        : <button key="send" type="submit" disabled={!draft.trim()}>发送</button>}
    </form>
    <ShareLink data={{ kind: 'feature', feature: feature.id, version: feature.version, compare, values,
      spot: feature.id === 'interactive-cat' ? spot : undefined }} />
  </section>
}
