import { lazy, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { siteQuestion } from '../../../shared/ai/siteTool'
import { useChat } from '@ai-sdk/react'
import { generateId } from 'ai'
import { Link } from 'react-router-dom'
import { projectProfiles } from '../../content/projects'
import { siteMetadata } from '../../content/catalog'
import { ChatRequestError, createChatTransport, messageSchemas } from '../../lib/ai/client'
import { chatTurns, emptyChatSession, isPrivateChat, setPrivateChat, saveChatSession, type ChatIssue, type ChatSession, type DemoDraft } from '../../lib/ai/chatSession'
import { useChatSession } from '../../lib/ai/useChatSession'
import { useChatFollow } from '../../lib/ai/useChatFollow'
import { useChatUndo } from '../../lib/ai/useChatUndo'
import type { PortfolioMessage } from '../../../shared/ai/contracts'
import { createChatTrace, homeChat } from '../../lib/ai/chatTrace'
import { ExploreEntry } from '../../lib/explore/entry'
import { mainLinks } from '../../lib/navLinks'
import ToolCard from './ToolCard'
import type { OpenArtifact } from './OpenDemoButton'
import CopyReply from './CopyReply'
import ReplyStatus from './ReplyStatus'
import SkillPreview from '../skills/SkillPreview'

const StreamingMarkdown = lazy(() => import('./StreamingMarkdown'))
const prompts = [
  { text: '介绍一下你的技术背景', icon: '◈' },
  { text: '有哪些关于闭包的文章？', icon: '⌕' },
  { text: '写一个防抖组件 Demo', icon: '⌘' },
  { text: siteQuestion, icon: '◇' },
]

const ChatWorkspace = () => {
  const explore = useContext(ExploreEntry)
  const [trace] = useState(createChatTrace)
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => trace.clear, [trace])
  const transport = useMemo(() => createChatTransport('/api/chat', {}, trace), [trace])
  const saved = useRef(emptyChatSession)
  const [privateChat, setPrivate] = useState(false)
  useEffect(() => { setPrivate(isPrivateChat()) }, [])
  const [session, setSession] = useState(emptyChatSession)
  const [retrySnapshot, setRetrySnapshot] = useState<PortfolioMessage[]>()
  const attempt = useRef<{ id: string; previous?: PortfolioMessage[]; issue?: ChatIssue; stopped?: boolean } | undefined>(undefined)
  const preferredSources = useRef<string | undefined>(undefined)
  const updateSession = useCallback((next: ChatSession, snapshot?: PortfolioMessage[]) => {
    saved.current = next
    setSession(next)
    if (snapshot) saveChatSession(next, snapshot)
  }, [])
  const editDemo = useCallback((demoDraft?: DemoDraft) => {
    const previous = saved.current.demoDraft
    if (previous?.['/App.tsx'] === demoDraft?.['/App.tsx'] && previous?.['/styles.css'] === demoDraft?.['/styles.css']) return
    updateSession({ ...saved.current, demoDraft })
  }, [updateSession])
  const { messages, setMessages, sendMessage, status, stop, clearError, regenerate } = useChat<PortfolioMessage>({
    transport, throttle: 40, messageMetadataSchema: messageSchemas.metadataSchema, dataPartSchemas: messageSchemas.dataSchemas,
    onError(error) {
      if (attempt.current && error instanceof ChatRequestError) attempt.current.issue = error.issue
    },
    onFinish(result) {
      const current = attempt.current
      if (!current) return
      attempt.current = undefined
      const issue: ChatIssue | undefined = result.isAbort ? { kind: current.stopped ? 'stopped' : 'interrupted' }
        : current.issue ?? (result.isDisconnect && !navigator.onLine ? { kind: 'offline' }
          : result.isError || result.isDisconnect || result.finishReason === 'interrupted' || result.finishReason === 'length' || result.finishReason === 'error'
            ? { kind: 'interrupted' } : undefined)
      trace.finish(current.id, issue)
      const snapshot = issue && current.previous ? current.previous : result.messages
      if (issue && current.previous) setMessages(snapshot)
      const issues = { ...saved.current.issues }
      if (issue) issues[current.id] = issue
      else delete issues[current.id]
      setRetrySnapshot(undefined)
      updateSession({ ...saved.current, pending: undefined, issues }, snapshot)
    },
  })
  const [artifact, setArtifact] = useState<OpenArtifact | null>(null)
  const [notice, setNotice] = useState('')
  const [resetting, setResetting] = useState(false)
  const mounted = useRef(true)
  const log = useRef<HTMLDivElement>(null)
  const textarea = useRef<HTMLTextAreaElement>(null)
  const focusAfterReset = useRef(false)
  const busy = !!session.pending || status === 'submitted' || status === 'streaming'
  const displayed = retrySnapshot ?? messages
  const conversation = displayed.length > 0
  useEffect(() => {
    if (form.current) return homeChat.mount({ trace, form: form.current, conversation })
  }, [trace, conversation])
  const turns = chatTurns(displayed)
  const lastQuestionId = turns[turns.length - 1]?.question.id
  const lastReply = displayed.slice().reverse().find(message => message.role === 'assistant')
  useEffect(() => {
    const latest = turns.at(-1)
    if (!busy && latest && lastReply && latest.replies.includes(lastReply) &&
      !lastReply.parts.some(part => part.type === 'text') &&
      lastReply.parts.some(part => part.type.startsWith('tool-'))) trace.committed(latest.question.id, true)
  }, [busy, lastReply, turns, trace])
  const input = session.draft
  const sendLabel = busy ? '停止生成' : '发送'

  const stopChat = useCallback(() => { void stop() }, [stop])
  const { ready } = useChatSession({ session, displayed, onRestore: setMessages, onSession: updateSession, onStop: stopChat })
  const { showLatest, scrollToLatest, resumeFollow, onScroll } = useChatFollow(log, displayed, retrySnapshot, status, preferredSources)
  const { undo, setUndo } = useChatUndo(textarea)

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false; attempt.current = undefined }
  }, [])

  useEffect(() => {
    const element = textarea.current
    if (!element) return
    element.style.height = 'auto'
    element.style.height = `${Math.min(element.scrollHeight, 200)}px`
  }, [input])

  useEffect(() => {
    if (!resetting && focusAfterReset.current) {
      focusAfterReset.current = false
      textarea.current?.focus()
    }
  }, [resetting, messages])

  const submit = (text: string, focusInput = true) => {
    if (!ready || busy || resetting || attempt.current || !text.trim()) return
    const question: PortfolioMessage = { id: generateId(), role: 'user', parts: [{ type: 'text', text: text.trim() }] }
    trace.begin(question.id, text.trim().length, false)
    attempt.current = { id: question.id }
    preferredSources.current = question.id
    resumeFollow()
    if (focusInput) textarea.current?.focus()
    setUndo(undefined)
    setNotice('')
    clearError()
    updateSession({ ...saved.current, draft: '', pending: question.id }, [...messages, question])
    void sendMessage(question)
  }

  const retry = (questionId: string) => {
    if (attempt.current || busy || resetting) return
    const previous = messages.some((message, index) => message.id === questionId && messages[index + 1]?.role === 'assistant') ? messages : undefined
    const question = messages.find(item => item.id === questionId)
    trace.begin(questionId, question?.parts.reduce((total, part) => total + (part.type === 'text' ? part.text.length : 0), 0) ?? 0, true)
    attempt.current = { id: questionId, previous }
    preferredSources.current = questionId
    setRetrySnapshot(previous)
    clearError()
    const issues = { ...saved.current.issues }
    delete issues[questionId]
    updateSession({ ...saved.current, pending: questionId, issues }, messages)
    void regenerate({ messageId: questionId })
  }

  const startNewChat = async () => {
    const { pending, ...previous } = saved.current
    const undoSession: ChatSession = pending
      ? { ...previous, issues: { ...previous.issues, [pending]: { kind: 'stopped' } } }
      : previous
    focusAfterReset.current = true
    trace.clear()
    setResetting(true)
    attempt.current = undefined
    preferredSources.current = undefined
    try {
      await stop()
      if (!mounted.current) return
      setUndo({ messages: displayed, session: undoSession })
      setMessages([])
      setRetrySnapshot(undefined)
      clearError()
      setArtifact(null)
      setNotice('新对话已开始，可撤销')
      updateSession(emptyChatSession, [])
      scrollToLatest()
    } finally {
      if (mounted.current) setResetting(false)
    }
  }

  const restoreChat = () => {
    if (!undo) return
    setMessages(undo.messages)
    updateSession(undo.session, undo.messages)
    setUndo(undefined)
    setNotice('已恢复上一段对话')
    scrollToLatest()
    textarea.current?.focus({ preventScroll: true })
  }

  return <section className={`chat-workspace${displayed.length ? ' is-conversation' : ''}`} aria-label="Jay 的数字助手">
    {!!displayed.length && <div className="chat-toolbar">
      <button type="button" className="chat-inspect" onClick={event => explore(event.currentTarget, 'trace')}>拆解回复</button>
      <button className="chat-new" type="button" disabled={!ready || resetting} onClick={() => { void startNewChat() }}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M12 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7M16 3l5 5M10 14l1-5 7-7 5 5-7 7z" /></svg>新对话
      </button>
    </div>}
    <div className="chat-body">
      {!displayed.length && <div className="chat-welcome">
        <h1>{siteMetadata.name}</h1>
        <p>前端开发笔记、交互实验和我的 AI 助手。</p>
        <SkillPreview />
      </div>}
      <div className={`chat-log${displayed.length ? ' has-messages' : ''}`} ref={log} role="log" aria-label="对话记录" aria-live="off" onScroll={onScroll}>
        {turns.map(({ question, replies }) => {
          const issue = session.issues[question.id]
          const streaming = session.pending === question.id && !retrySnapshot
          return <div key={question.id} data-chat-turn={question.id}>
            <article className="chat-message chat-message-user" aria-label="你的消息">
              <span className="sr-only">你</span>
              {question.parts.map((part, index) => part.type === 'text' && <p className="chat-user-text" key={index}>{part.text}</p>)}
            </article>
            {replies.map(message => {
              const text = message.parts.flatMap(part => part.type === 'text' ? [part.text] : []).join('\n')
              return <article key={message.id} className="chat-message chat-message-assistant" aria-label="助手回复">
                <span className="sr-only">Jay 的助手</span>
                {message.parts.map((part, index) => part.type === 'text'
                  ? <Suspense key={index} fallback={<p>{part.text}</p>}><StreamingMarkdown text={part.text} trace={retrySnapshot ? undefined : trace} questionId={question.id} final={!streaming} /></Suspense>
                  : <ToolCard key={index} part={part} pending={streaming} onArtifact={setArtifact} />)}
                {!streaming && text && <CopyReply text={text} />}
              </article>
            })}
            {issue && <ReplyStatus issue={issue} onRetry={!busy && lastQuestionId === question.id ? () => retry(question.id) : undefined} />}
          </div>
        })}
        {busy && <p role="status" className="chat-muted"><span className="chat-thinking" aria-hidden="true" />{status === 'submitted' ? '正在连接助手…' : '正在回复…'}</p>}
      </div>
      {showLatest && <button className="chat-latest" type="button" aria-label="回到最新消息" onClick={scrollToLatest}>↓</button>}
    </div>
    <div className="chat-input-area">
      {undo && <div className="chat-undo"><span>已开始新对话</span>
        <button className="chat-undo-button" type="button" onClick={restoreChat}>撤销</button>
      </div>}
      <form ref={form} className="chat-composer" onSubmit={event => { event.preventDefault(); submit(input) }}>
        <label className="sr-only" htmlFor="chat-input">向 Jay 的助手提问</label>
        <textarea ref={textarea} id="chat-input" value={input} onChange={event => {
          setUndo(undefined)
          updateSession({ ...saved.current, draft: event.target.value }, displayed)
        }} placeholder="问问 Jay 的助手…" rows={1} maxLength={2000} disabled={!ready || resetting} aria-describedby="chat-input-hint" onKeyDown={event => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && event.keyCode !== 229) { event.preventDefault(); submit(input) }
        }} />
        <div className="chat-composer-footer">
          <small id="chat-input-hint">{input.length > 0 ? `${input.length}/2000 · ` : ''}Enter 发送 · Shift + Enter 换行</small>
          <label className="chat-privacy" title="清除本标签页已存的对话和草稿。提问仍会发送给模型服务。">
            <input type="checkbox" checked={privateChat} disabled={!ready} onChange={event => {
              const enabled = event.target.checked
              if (!enabled && (displayed.length || input || session.demoDraft) &&
                !window.confirm('恢复保存后，当前对话和草稿也会保存在本标签页。继续吗？')) return
              setPrivateChat(enabled)
              setPrivate(enabled)
              if (!enabled) saveChatSession(saved.current, displayed)
              setNotice(enabled ? '本标签页不再保存对话和草稿。提问仍会发送给模型服务。' : '已恢复本标签页保存')
            }} />
            不保存对话
          </label>
          <button className="chat-send" type={busy ? 'button' : 'submit'} aria-label={sendLabel} title={sendLabel}
            disabled={!busy && (!ready || resetting || !input.trim())} onClick={() => {
              if (!busy) return
              if (attempt.current) attempt.current.stopped = true
              void stop()
            }}>
            {busy ? <span className="chat-stop-icon" aria-hidden="true" /> : <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 20V4m-7 7 7-7 7 7" /></svg>}
          </button>
        </div>
      </form>
      {!displayed.length && <>
        <div className="chat-prompts">
          {prompts.map(({ text, icon }) => <button type="button" disabled={!ready || busy} key={text}
            onClick={() => submit(text, !matchMedia('(pointer: coarse)').matches)}>
            <span aria-hidden="true">{icon}</span>{text}
          </button>)}
        </div>
        <div className="chat-links">
          <a className="chat-browse" href={projectProfiles[0].href} target="_blank" rel="noopener noreferrer">GitHub ↗</a>
          <Link className="chat-browse" to={mainLinks[0].to}>浏览文章 <span aria-hidden="true">→</span></Link>
          <button type="button" className="chat-browse" onClick={event => explore(event.currentTarget)}>
            <span aria-hidden="true">◇</span>自己逛逛
          </button>
        </div>
      </>}
    </div>
    <span className="sr-only" role="status">{notice}</span>
    {artifact && <artifact.Panel artifact={artifact.artifact} trigger={artifact.trigger}
      draft={session.demoDraft} onDraftChange={editDemo} onClose={() => setArtifact(null)} />}
  </section>
}
export default ChatWorkspace
