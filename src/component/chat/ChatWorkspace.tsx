import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useChat } from '@ai-sdk/react'
import { generateId, validateUIMessages } from 'ai'
import { Link } from 'react-router-dom'
import { siteMetadata } from '../../content/catalog'
import { ChatRequestError, createChatTransport, messageSchemas } from '../../lib/ai/client'
import { chatTurns, emptyChatSession, loadChatSession, saveChatSession, type ChatIssue, type ChatSession, type DemoDraft } from '../../lib/ai/chatSession'
import type { PortfolioMessage } from '../../../shared/ai/contracts'
import { mainLinks } from '../../lib/navLinks'
import ToolCard from './ToolCard'
import type { OpenArtifact } from './OpenDemoButton'
import CopyReply from './CopyReply'
import ReplyStatus from './ReplyStatus'

const StreamingMarkdown = lazy(() => import('./StreamingMarkdown'))
const prompts = [
  { text: '介绍一下你的技术背景', icon: '◈' },
  { text: '有哪些关于闭包的文章？', icon: '⌕' },
  { text: '写一个防抖组件 Demo', icon: '⌘' },
  { text: '如何联系你？', icon: '↗' },
]

const ChatWorkspace = () => {
  const transport = useMemo(() => createChatTransport(), [])
  const saved = useRef(emptyChatSession)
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
      const snapshot = issue && current.previous ? current.previous : result.messages
      if (issue && current.previous) setMessages(snapshot)
      const issues = { ...saved.current.issues }
      if (issue) issues[current.id] = issue
      else delete issues[current.id]
      setRetrySnapshot(undefined)
      updateSession({ ...saved.current, pending: undefined, issues }, snapshot)
    },
  })
  const [ready, setReady] = useState(false)
  const [artifact, setArtifact] = useState<OpenArtifact | null>(null)
  const [notice, setNotice] = useState('')
  const [resetting, setResetting] = useState(false)
  const [undo, setUndo] = useState<{ messages: PortfolioMessage[]; session: ChatSession }>()
  const [animatedQuestion, setAnimatedQuestion] = useState<string>()
  const mounted = useRef(true)
  const log = useRef<HTMLDivElement>(null)
  const textarea = useRef<HTMLTextAreaElement>(null)
  const [showLatest, setShowLatest] = useState(false)
  const follow = useRef(true)
  const focusAfterReset = useRef(false)
  const busy = !!session.pending || status === 'submitted' || status === 'streaming'
  const displayed = retrySnapshot ?? messages
  const turns = chatTurns(displayed)
  const lastQuestionId = turns[turns.length - 1]?.question.id
  const lastReply = displayed.slice().reverse().find(message => message.role === 'assistant')
  const input = session.draft
  const sendLabel = busy ? '停止生成' : '发送'

  useEffect(() => {
    mounted.current = true
    let cancelled = false
    const interruptOnPageHide = () => { void stop() }
    window.addEventListener('pagehide', interruptOnPageHide)
    void (async () => {
      const stored = loadChatSession()
      let restored: PortfolioMessage[] = []
      try {
        restored = await validateUIMessages<PortfolioMessage>({ messages: stored.messages, ...messageSchemas })
      } catch {
        // A tool card from an older contract must not erase the questions or text replies.
        const textOnly = stored.messages.flatMap(message => {
          if (!message || typeof message !== 'object' || !('parts' in message) || !Array.isArray(message.parts)) return []
          return [{ ...message, parts: message.parts.filter((part: unknown) =>
            part && typeof part === 'object' && 'type' in part && part.type === 'text') }]
        })
        try { restored = await validateUIMessages<PortfolioMessage>({ messages: textOnly, ...messageSchemas }) } catch { /* Preserve the draft even if history is damaged. */ }
      }
      if (cancelled) return
      setMessages(restored)
      updateSession(stored.session)
      setReady(true)
    })()
    return () => {
      cancelled = true
      mounted.current = false
      window.removeEventListener('pagehide', interruptOnPageHide)
      attempt.current = undefined
      void stop()
    }
  }, [setMessages, stop, updateSession])

  useEffect(() => {
    if (!undo) return
    const timer = window.setTimeout(() => {
      if (document.activeElement?.classList.contains('chat-undo-button')) textarea.current?.focus()
      setUndo(undefined)
    }, 8000)
    return () => clearTimeout(timer)
  }, [undo])

  useEffect(() => {
    if (ready) saveChatSession(session, displayed)
  }, [displayed, ready, session])

  useEffect(() => {
    const element = log.current
    if (!element || !follow.current) return
    const turn = preferredSources.current ? element.querySelector(`[data-chat-turn="${CSS.escape(preferredSources.current)}"]`) : null
    const sourceList = turn?.querySelector('.ai-article-list')
    if (sourceList && !retrySnapshot) {
      preferredSources.current = undefined
      element.scrollTop += sourceList.getBoundingClientRect().top - element.getBoundingClientRect().top - 12
      if (element.scrollHeight - element.scrollTop - element.clientHeight >= 80) {
        follow.current = false
        setShowLatest(true)
      }
      return
    }
    element.scrollTop = element.scrollHeight
  }, [displayed, retrySnapshot, status])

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

  const scrollToLatest = () => {
    follow.current = true
    setShowLatest(false)
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }

  const submit = (text: string, focusInput = true) => {
    if (!ready || busy || resetting || attempt.current || !text.trim()) return
    const question: PortfolioMessage = { id: generateId(), role: 'user', parts: [{ type: 'text', text: text.trim() }] }
    attempt.current = { id: question.id }
    preferredSources.current = question.id
    follow.current = true
    setShowLatest(false)
    if (focusInput) textarea.current?.focus()
    if (!displayed.length) setAnimatedQuestion(question.id)
    setUndo(undefined)
    setNotice('')
    clearError()
    updateSession({ ...saved.current, draft: '', pending: question.id }, [...messages, question])
    void sendMessage(question)
  }

  const retry = (questionId: string) => {
    if (attempt.current || busy || resetting) return
    const previous = messages.some((message, index) => message.id === questionId && messages[index + 1]?.role === 'assistant') ? messages : undefined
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
      {lastReply?.metadata?.simulated && <span className="chat-mode">演示模式</span>}
      <button className="chat-new" type="button" disabled={!ready || resetting} onClick={() => { void startNewChat() }}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M12 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7M16 3l5 5M10 14l1-5 7-7 5 5-7 7z" /></svg>新对话
      </button>
    </div>}
    <div className="chat-body">
      {!displayed.length && <div className="chat-welcome">
        <h1>{siteMetadata.name}</h1>
        <p>前端开发笔记、交互实验和我的 AI 助手。</p>
      </div>}
      <div className={`chat-log${displayed.length ? ' has-messages' : ''}`} ref={log} role="log" aria-label="对话记录" aria-live="off" onScroll={() => {
        const element = log.current
        if (element) {
          follow.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80
          setShowLatest(!follow.current)
        }
      }}>
        {turns.map(({ question, replies }) => {
          const issue = session.issues[question.id]
          const streaming = session.pending === question.id && !retrySnapshot
          return <div key={question.id} data-chat-turn={question.id}>
            <article className="chat-message chat-message-user" data-entering={question.id === animatedQuestion || undefined} aria-label="你的消息">
              <span className="sr-only">你</span>
              {question.parts.map((part, index) => part.type === 'text' && <p className="chat-user-text" key={index}>{part.text}</p>)}
            </article>
            {replies.map(message => {
              const text = message.parts.flatMap(part => part.type === 'text' ? [part.text] : []).join('\n')
              return <article key={message.id} className="chat-message chat-message-assistant" aria-label="助手回复">
                <span className="sr-only">Jay 的助手</span>
                {message.parts.map((part, index) => part.type === 'text'
                  ? <Suspense key={index} fallback={<p>{part.text}</p>}><StreamingMarkdown text={part.text} /></Suspense>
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
      <form className="chat-composer" onSubmit={event => { event.preventDefault(); submit(input) }}>
        <label className="sr-only" htmlFor="chat-input">向 Jay 的助手提问</label>
        <textarea ref={textarea} id="chat-input" value={input} onChange={event => {
          setUndo(undefined)
          updateSession({ ...saved.current, draft: event.target.value }, displayed)
        }} placeholder="问问 Jay 的助手…" rows={1} maxLength={2000} disabled={!ready || resetting} aria-describedby="chat-input-hint" onKeyDown={event => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && event.keyCode !== 229) { event.preventDefault(); submit(input) }
        }} />
        <div className="chat-composer-footer">
          <small id="chat-input-hint">{input.length > 0 ? `${input.length}/2000 · ` : ''}Enter 发送 · Shift + Enter 换行</small>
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
        <Link className="chat-browse" to={mainLinks[0].to}>浏览文章 <span aria-hidden="true">→</span></Link>
      </>}
    </div>
    <span className="sr-only" role="status">{notice}</span>
    {artifact && <artifact.Panel artifact={artifact.artifact} trigger={artifact.trigger}
      draft={session.demoDraft} onDraftChange={editDemo} onClose={() => setArtifact(null)} />}
  </section>
}
export default ChatWorkspace
