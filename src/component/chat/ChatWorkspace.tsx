import { lazy, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { siteQuestion } from '../../../shared/ai/siteTool'
import { useChat } from '@ai-sdk/react'
import { generateId } from 'ai'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { publicSource, useReadingIndex } from '../../lib/ai/readingIndex'
import { projectProfiles } from '../../content/projects'
import { getArticle, siteMetadata } from '../../content/catalog'
import { ChatRequestError, createChatTransport, messageArticles, messageSchemas } from '../../lib/ai/client'
import { chatTurns, emptyChatSession, isPrivateChat, setPrivateChat, saveChatSession, type ChatIssue, type ChatSession, type DemoDraft } from '../../lib/ai/chatSession'
import { useChatSession } from '../../lib/ai/useChatSession'
import { useChatFollow } from '../../lib/ai/useChatFollow'
import { useChatUndo } from '../../lib/ai/useChatUndo'
import { contractVersion, sourceReferenceSchema, type PortfolioMessage, type Source } from '../../../shared/ai/contracts'
import { createChatTrace, homeChat } from '../../lib/ai/chatTrace'
import { useGuideActivity } from '../../lib/ai/guideActivity'
import { ExploreEntry } from '../../lib/explore/entry'
import { HomeSkills, ReadingLinks, Shortcuts } from './Shortcuts'
import type { Study } from '../../../shared/ai/study'
import { preference, published, stepsFor, studyRequest } from '../../lib/ai/learning'
import { nextStep, useStudy } from '../../lib/ai/useStudy'
import StudyPanel, { StudyCard } from './StudyPanel'
import ReplyProgress from './ReplyProgress'
import ToolCard from './ToolCard'
import type { OpenArtifact } from './OpenDemoButton'
import CopyReply from './CopyReply'
import ReplyStatus from './ReplyStatus'

const StreamingMarkdown = lazy(() => import('./StreamingMarkdown'))
const prompts = [
  { text: '介绍一下 Jay 的技术背景', icon: '◈' },
  { text: '有哪些关于闭包的文章？', icon: '⌕' },
  { text: '打开防抖 Demo', icon: '⌘' },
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
  const study = useStudy(privateChat)
  const [preview, setPreview] = useState<Study>()
  const currentPlan = study.progress?.plan
  const studyLabel = !currentPlan ? '学习路线' : nextStep(currentPlan, study.progress) ? '继续学习' : '学习回顾'
  const openStudy = (path?: string) => {
    const article = path && published(path)
    setPreview(article ? preference(article.path) : currentPlan ?? preference('/posts/js_core/closure'))
  }
  useEffect(() => { setPrivate(isPrivateChat()) }, [])
  const [session, setSession] = useState(emptyChatSession)
  const [retrySnapshot, setRetrySnapshot] = useState<PortfolioMessage[]>()
  const attempt = useRef<{ id: string; previous?: PortfolioMessage[]; issue?: ChatIssue; stopped?: boolean } | undefined>(undefined)
  const [suggestion, setSuggestion] = useState('')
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
  const readingIndex = useReadingIndex(!!preview || displayed.some(m => !!m.metadata?.study || m.parts.some(p => p.type === 'tool-recommendArticles')))
  const lastQuestionId = turns[turns.length - 1]?.question.id
  const lastReply = displayed.slice().reverse().find(message => message.role === 'assistant')
  useEffect(() => {
    const latest = turns.at(-1)
    if (!busy && latest && lastReply && latest.replies.includes(lastReply) &&
      !lastReply.parts.some(part => part.type === 'text') &&
      lastReply.parts.some(part => part.type.startsWith('tool-'))) trace.committed(latest.question.id, true)
  }, [busy, lastReply, turns, trace])
  const input = session.draft
  const [focused, setFocused] = useState(false)
  useGuideActivity(trace, focused, !!input)
  const [welcome, setWelcome] = useState('想了解什么？问问阿橘…')
  useEffect(() => {
    if (conversation) return
    const greet = () => {
      const hour = new Date().getHours()
      const greeting = hour < 5 ? '夜深了' : hour < 12 ? '早上好' : hour < 14 ? '中午好' : hour < 18 ? '下午好' : '晚上好'
      setWelcome(greeting + '，想和阿橘聊点什么？')
    }
    greet()
    window.addEventListener('focus', greet)
    return () => window.removeEventListener('focus', greet)
  }, [conversation])
  const placeholder = session.reference ? '围绕这一节提问…' : session.newTopic ? '开始一个新话题…'
    : conversation ? '继续提问…' : welcome
  const sendLabel = busy ? '停止生成' : '发送'

  const stopChat = useCallback(() => { void stop() }, [stop])
  const { ready } = useChatSession({ session, displayed, onRestore: setMessages, onSession: updateSession, onStop: stopChat })
  const { showLatest, scrollToLatest, resumeFollow, onScroll } = useChatFollow(log, lastQuestionId)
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

  // Some mobile browsers resize only the visual viewport when the keyboard opens.
  useEffect(() => {
    const viewport = window.visualViewport
    const layout = form.current?.closest<HTMLElement>('.site-layout-home')
    if (!viewport || !layout) return
    const sync = () => {
      if (viewport.scale === 1 && viewport.height < window.innerHeight - 100) {
        layout.style.setProperty('--keyboard-height', viewport.height + 'px')
        if (document.activeElement === textarea.current) form.current?.scrollIntoView({ block: 'nearest' })
      } else layout.style.removeProperty('--keyboard-height')
    }
    sync()
    viewport.addEventListener('resize', sync)
    return () => {
      viewport.removeEventListener('resize', sync)
      layout.style.removeProperty('--keyboard-height')
    }
  }, [])

  const location = useLocation()
  const navigate = useNavigate()
  useEffect(() => {
    const state: unknown = location.state
    if (!ready || !state || typeof state !== 'object') return
    if ('showStudy' in state && state.showStudy === true) {
      setPreview(currentPlan ?? preference('/posts/js_core/closure'))
      void navigate('/', { replace: true, state: null, preventScrollReset: true })
      return
    }
    if (!('askSection' in state)) return
    const result = sourceReferenceSchema.safeParse(state.askSection)
    const ref = result.success && result.data
    const article = ref && getArticle(ref.path)
    if (ref && article && article.status === 'published') {
      const heading = 'heading' in state && typeof state.heading === 'string' ? state.heading.slice(0, 140) : undefined
      updateSession({ ...saved.current, reference: { ...ref, title: article.title, heading } })
      textarea.current?.focus()
    }
    void navigate('/', { replace: true, state: null, preventScrollReset: true })
  }, [location.state, navigate, ready, updateSession, currentPlan])

  const fillDraft = (text: string) => {
    setSuggestion('')
    setUndo(undefined)
    updateSession({ ...saved.current, draft: text }, displayed)
    textarea.current?.focus()
  }
  const suggest = (text: string) => {
    if (input && input !== text) {
      setSuggestion(text)
      textarea.current?.focus()
    } else fillDraft(text)
  }
  const selectSource = ({ path, anchor, title, heading, version }: Source) => {
    updateSession({ ...saved.current, reference: { path, anchor, title, heading, version } }, displayed)
    textarea.current?.focus()
  }

  const submit = (text: string) => {
    if (!ready || busy || resetting || attempt.current || !text.trim()) return
    const { reference, newTopic } = saved.current
    const metadata = { contractVersion, newTopic, reference: reference && { path: reference.path, anchor: reference.anchor, version: reference.version } }
    const question: PortfolioMessage = { id: generateId(), role: 'user', metadata, parts: [{ type: 'text', text: text.trim() }] }
    const previous = !newTopic && lastReply ? lastReply.metadata?.references ?? messageArticles(lastReply) : undefined
    const previousPlan = newTopic || reference ? undefined : lastReply?.metadata?.study
    const focus = reference?.path ?? previousPlan?.target ?? (previous?.length === 1 ? previous[0].path : undefined)
    const request = studyRequest(text.trim(), focus, currentPlan, previousPlan)
    if (request) {
      const { plan, intent } = request
      const steps = plan ? stepsFor(plan) : []
      const next = plan && nextStep(plan, study.progress)
      const answer = !plan ? (intent === 'resume' ? '还没有开始的路线。可以先选一个学习目标。'
        : '你想学哪一部分？可以从本站已发布的文章里选一个目标。')
        : intent === 'resume' ? next ? '上次的路线可以从《' + next.article.title + '》继续。' : '这条路线已完成。可以复习，或选择新的目标。'
          : intent === 'related' ? '可以沿着这条线索继续读，留意每一步之间的联系。'
            : (plan.practice ? '先动手验证，再回看原理。' : plan.level === 'beginner' ? '从基础开始，每一步只读一个重点。' : '从目标章节开始，再看关联应用。')
              + '建议预留约 ' + Math.min(plan.minutes, steps.length * 5) + ' 分钟。'
      const reply: PortfolioMessage = {
        id: generateId(), role: 'assistant', parts: [{ type: 'text', text: answer }],
        metadata: { contractVersion, direct: true, continued: false, localStudy: true, study: plan,
          references: steps.map(({ article, anchor }) => ({ path: article.path + '/', anchor, version: readingIndex?.version })) },
      }
      const snapshot = [...messages, { ...question, metadata: { contractVersion, localStudy: true } }, reply]
      trace.clear()
      setMessages(snapshot)
      setSuggestion('')
      setUndo(undefined)
      clearError()
      resumeFollow()
      updateSession({ ...saved.current, draft: '', reference: undefined, newTopic: false }, snapshot)
      if (matchMedia('(pointer: coarse)').matches) textarea.current?.blur()
      return
    }
    trace.begin(question.id, text.trim().length, false)
    attempt.current = { id: question.id }
    setSuggestion('')
    resumeFollow()
    if (matchMedia('(pointer: coarse)').matches) textarea.current?.blur()
    else textarea.current?.focus()
    setUndo(undefined)
    setNotice('')
    clearError()
    updateSession({ ...saved.current, draft: '', reference: undefined, newTopic: false, pending: question.id }, [...messages, question])
    void sendMessage(question)
  }

  const retry = (questionId: string) => {
    if (attempt.current || busy || resetting) return
    const previous = messages.some((message, index) => message.id === questionId && messages[index + 1]?.role === 'assistant') ? messages : undefined
    const question = messages.find(item => item.id === questionId)
    trace.begin(questionId, question?.parts.reduce((total, part) => total + (part.type === 'text' ? part.text.length : 0), 0) ?? 0, true)
    attempt.current = { id: questionId, previous }
    resumeFollow()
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
    setSuggestion('')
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
      <button type="button" className="study-entry" disabled={!ready || busy} onClick={() => openStudy()}>{studyLabel}</button>
      <button type="button" className="chat-inspect" onClick={event => explore(event.currentTarget, 'trace')}>拆解回复</button>
      <button className="chat-new" type="button" disabled={!ready || resetting} onClick={() => { void startNewChat() }}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M12 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7M16 3l5 5M10 14l1-5 7-7 5 5-7 7z" /></svg>新对话
      </button>
    </div>}
    <div className="chat-body">
      {!displayed.length && <div className="chat-welcome">
        <h1>{siteMetadata.name}</h1>
        <p>前端、算法和英语笔记，还有一些动手实验。</p>
      </div>}
      <div className={`chat-log${displayed.length ? ' has-messages' : ''}`} ref={log} role="log" aria-label="对话记录" aria-live="off" onScroll={onScroll}>
        {turns.map(({ question, replies }) => {
          const issue = session.issues[question.id]
          const questionText = question.parts.flatMap(part => part.type === 'text' ? [part.text] : []).join('\n')
          const streaming = session.pending === question.id && !retrySnapshot
          return <div key={question.id} data-chat-turn={question.id}>
            <article className="chat-message chat-message-user" aria-label="你的消息">
              <span className="sr-only">你</span>
              {question.parts.map((part, index) => part.type === 'text' && <p className="chat-user-text" key={index}>{part.text}</p>)}
            </article>
            {replies.map(message => {
              const text = message.parts.flatMap(part => part.type === 'text' ? [part.text] : []).join('\n')
              const sources = messageArticles(message)
              const evidence = message.metadata?.references?.map((ref, i) => {
                const source = sources?.[i]
                return source && ref.path === source.path && ref.anchor === source.anchor && source.version === ref.version
                  && publicSource(source, readingIndex) ? source : undefined
              })
              return <article key={message.id} className="chat-message chat-message-assistant" aria-label="助手回复">
                {message.parts.map((part, index) => ({ part, index })).sort((a, b) =>
                  Number(b.part.type === 'text') - Number(a.part.type === 'text')).map(({ part, index }) => part.type === 'text'
                  ? <Suspense key={index} fallback={<p>{part.text}</p>}><StreamingMarkdown evidence={evidence} text={part.text} trace={retrySnapshot ? undefined : trace} questionId={question.id} final={!streaming} /></Suspense>
                  : <ToolCard key={index} onStudy={openStudy} index={readingIndex} part={part} pending={streaming} onArtifact={setArtifact} onReference={selectSource} />)}
                {message.metadata?.localStudy && (message.metadata.study && published(message.metadata.study.target)
                  ? <StudyCard plan={message.metadata.study} study={study} index={readingIndex} edit={() => setPreview(message.metadata?.study)} />
                  : <button type="button" onClick={() => openStudy()}>选择学习目标</button>)}
                {!streaming && <div className="reply-actions">
                  {text && <CopyReply text={text} />}
                  {!issue && <button type="button" className="edit-question" disabled={busy}
                    onClick={() => suggest(questionText)}>编辑后重问</button>}
                  {message.metadata?.direct && <small>站内直达 · 未调用模型</small>}
                </div>}
              </article>
            })}
            {issue && <button type="button" className="edit-question" disabled={busy}
              onClick={() => suggest(questionText)}>编辑问题</button>}
            {issue && <ReplyStatus issue={issue} onRetry={!busy && lastQuestionId === question.id ? () => retry(question.id) : undefined} />}
          </div>
        })}
        {busy && <ReplyProgress trace={trace} />}
      </div>
      {showLatest && <button className="chat-latest" type="button" aria-label="回到最新消息" onClick={scrollToLatest}>↓</button>}
    </div>
    <div className="chat-input-area">
      {undo && <div className="chat-undo"><span>已开始新对话</span>
        <button className="chat-undo-button" type="button" onClick={restoreChat}>撤销</button>
      </div>}
      {conversation && <div className="conversation-actions">
        <Shortcuts compact />
        <button type="button" className="change-topic" disabled={busy} onClick={() => {
          updateSession({ ...saved.current, reference: undefined, newTopic: true }, displayed)
          textarea.current?.focus()
        }}>换主题</button>
      </div>}
      {(session.reference || session.newTopic) && <div className="draft-context">
        <span>{session.reference ? '围绕《' + session.reference.title + '》' + (session.reference.heading || '') : '新主题 · 不带入之前的问题'}</span>
        <button type="button" aria-label={session.reference ? '移除引用' : '取消换主题'} onClick={() => {
          updateSession({ ...saved.current, reference: undefined, newTopic: !!session.reference }, displayed)
        }}>×</button>
      </div>}
      {suggestion && <div className="draft-choice" role="group" aria-label="保留当前草稿">
        <span>已有草稿，要加入「{suggestion}」吗？</span>
        <button type="button" disabled={input.length + suggestion.length >= 2000} onClick={() => fillDraft(input + '\n' + suggestion)}>追加</button>
        <button type="button" onClick={() => fillDraft(suggestion)}>替换</button>
        <button type="button" onClick={() => { setSuggestion(''); textarea.current?.focus() }}>保留原文</button>
      </div>}
      <form ref={form} className="chat-composer" onSubmit={event => { event.preventDefault(); submit(input) }}>
        <label className="sr-only" htmlFor="chat-input">向 Jay 的助手提问</label>
        <textarea ref={textarea} id="chat-input" value={input} placeholder={placeholder}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onChange={event => {
          setUndo(undefined)
          updateSession({ ...saved.current, draft: event.target.value }, displayed)
        }} rows={1} maxLength={2000} disabled={!ready || resetting} aria-describedby="chat-input-hint chat-disclosure" onKeyDown={event => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && event.keyCode !== 229 && !matchMedia('(pointer: coarse)').matches) { event.preventDefault(); submit(input) }
        }} />
        <div className="chat-composer-footer">
          <small id="chat-input-hint">{input.length > 0 && input.length < 1800 ? `${input.length}/2000 · ` : ''}Enter 发送 · Shift + Enter 换行</small>
          {input.length >= 1800 && <span className="draft-count">{input.length}/2000</span>}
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
      <p id="chat-disclosure" className="chat-disclaimer">提问和近期上下文可能发送至 AI 服务，请勿填写隐私信息。</p>
      {!conversation && <>
        <Shortcuts compact={false} />
        <div className="chat-prompts" role="group" aria-label="示例问题，点选后可编辑">
          {prompts.map(({ text, icon }) => <button type="button" disabled={!ready || busy} key={text}
            title="填入输入框，编辑后发送" onClick={() => suggest(text)}>
            <span aria-hidden="true">{icon}</span>{text}
          </button>)}
        </div>
        <div className="chat-links">
          <button type="button" className="chat-browse" disabled={!ready} onClick={() => openStudy()}>{studyLabel}</button>
          <a className="chat-browse" href={projectProfiles[0].href} target="_blank" rel="noopener noreferrer">GitHub ↗</a>
          <ReadingLinks />
          <Link className="chat-browse" to="/projects/">作品 →</Link>
          <button type="button" className="chat-browse" onClick={event => explore(event.currentTarget)}>
            <span aria-hidden="true">◇</span>直接看实现
          </button>
        </div>
        <HomeSkills />
      </>}
    </div>
    <span className="sr-only" role="status">{notice}</span>
    {preview && <StudyPanel plan={preview} study={study} index={readingIndex} close={() => setPreview(undefined)} />}
    {artifact && <artifact.Panel artifact={artifact.artifact} trigger={artifact.trigger}
      draft={session.demoDraft} onDraftChange={editDemo} onClose={() => setArtifact(null)} />}
  </section>
}
export default ChatWorkspace
