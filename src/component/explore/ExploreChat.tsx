import { ArrowUp } from 'lucide-react'
import { useComposer } from '../chat/useComposer'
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
  const { textarea, onKeyDown } = useComposer(draft)
  const [issue, setIssue] = useState<ChatIssue>()
  const [sent, setSent] = useState<typeof context>()
  const [labels, setLabels] = useState<string[]>([])
  const scroll = useRef<HTMLDivElement>(null)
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
    const el = scroll.current
    if (!el || !visible || !messages.length || !follow.current) return
    el.scrollTop = el.scrollHeight
  }, [visible, messages, issue, busy])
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
    <div className={styles.discussion} ref={scroll} onScroll={event => {
      const el = event.currentTarget
      follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 32
    }}>
      <div className={styles.snapshot}>
        <div className={styles.row}><strong>{target} · {mode}</strong><small>{effect}{compare && ' · 对比中'}</small></div>
        <div>{changes || '原版参数'}</div>
        {last && last !== changes && <small>最近变化 · {last}</small>}
      </div>
      {!messages.length && <small>提问会附带实验参数、对比状态和实验输入。这里的对话与「问阿橘」相互独立。</small>}
      {!busy && <div className={styles.suggestions}>
        <button type="button" onClick={() => ask(revision ? '刚才的调整改变了什么？为什么？' : feature.question)}>{revision ? '解释刚才的变化' : '讲讲运行原理'}</button>
        <button type="button" onClick={() => ask('结合源码解释关键计算，给我一个可验证的小实验。')}>结合源码讲</button>
        <button type="button" disabled={!!draft} onClick={() => {
          textarea.current?.focus()
          setDraft(feature.id === 'interactive-cat'
            ? '把转头幅度调到 15°，和原版对比' : '改成横向，起点控制距离调到 75%，和原版对比')
        }}>试试演示</button>
      </div>}
      <ShareLink data={{ kind: 'feature', feature: feature.id, version: feature.version, compare, values,
        spot: feature.id === 'interactive-cat' ? spot : undefined }} />
      {messages.length > 0 && <div className={styles.log} role="log" aria-label="拆解对话">
        {messages.map(message => {
          const text = message.parts.flatMap(part => part.type === 'text' ? [part.text] : []).join('')
          return message.role === 'user'
            ? <div className={styles.question} key={message.id}><small>{labels[index++]}</small><div>{text}</div></div>
            : <div key={message.id}><StreamingMarkdown text={text} /></div>
        })}
        {busy && <small role="status">正在回复…</small>}
      </div>}
      {proposal && sent && <AgentCard key={latest?.id} proposal={proposal} experiment={experiment}
        sent={sent} current={context} openExperiment={openExperiment} record={summary => { outcome.current = summary }} />}
      {stale && !proposal && <small>实验上下文已更新，之前的讲解对应提问时的状态。</small>}
      {issue && !busy && <ReplyStatus issue={issue} onRetry={() => {
        setIssue(undefined)
        follow.current = true
        void regenerate({ body: { agent: true, explore: sent } })
      }} />}
    </div>
    <form className="chat-composer" onSubmit={event => {
      event.preventDefault()
      if (busy || !draft.trim()) return
      ask(draft)
      setDraft('')
      if (matchMedia('(pointer: coarse)').matches) textarea.current?.blur()
      else textarea.current?.focus()
    }}>
      <div>
        <textarea ref={textarea} rows={1} value={draft} maxLength={1000}
          placeholder="问问当前实验…" aria-label="询问当前拆解" aria-describedby="explore-input-hint"
          onChange={event => setDraft(event.target.value)} onKeyDown={onKeyDown} />
        <span className="sr-only" id="explore-input-hint">电脑按 Enter 发送，Shift + Enter 换行。手机点发送按钮。</span>
        {draft.length >= 900 && <span className="draft-count">{draft.length}/1000</span>}
      </div>
      <button className="chat-send" type={busy ? 'button' : 'submit'} aria-label={busy ? '停止生成' : '发送'}
        title={busy ? '停止生成' : '发送'} disabled={!busy && !draft.trim()} onClick={() => { if (busy) void stop() }}>
        {busy ? <span className="chat-stop-icon" aria-hidden /> : <ArrowUp size={22} aria-hidden />}
      </button>
    </form>
  </section>
}
