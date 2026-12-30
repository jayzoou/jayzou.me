import { comparesSiteRetrieval, explainedTopic, ragOverview, recoveryLabels, requestedTopic, situation, situations } from '../../../shared/ai/discovery'
import { compareLinks } from '../../lib/ai/compareLinks'
import { ComparisonEvidence } from './ComparisonEvidence'
import { DecisionEvidence } from './DecisionEvidence'
import { askPath } from '../../lib/pageRoutes'
import { useComposer } from './useComposer'
import { useKeyboardViewport } from '../../lib/useKeyboardViewport'
import './chat.css'
import { studyKeyFor, studyPath } from '../../../shared/ai/chapters'
import { lazy, Suspense, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { ArrowDown, ArrowUp, ArrowUpLeft, BookOpen, CirclePlay, FlaskConical, GitCompare, Lightbulb, ChevronDown, FolderGit2, Layers, Pencil, ShieldAlert, ShieldCheck, ShieldOff, SquarePen, Undo2, UserRound, X } from 'lucide-react'
import { ExploreEntry } from '../../lib/explore/entry'
import { useChat } from '@ai-sdk/react'
import { generateId } from 'ai'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { publicSource, useReadingIndex } from '../../lib/ai/readingIndex'
import { getArticle } from '../../content/catalog'
import { replyReplay } from '../../content/projects'
import { ChatRequestError, createChatTransport, messageArticles, messageSchemas } from '../../lib/ai/client'
import { isPrivateChat, setPrivateChat } from '../../lib/ai/chatPrivacy'
import { chatTurns, emptyChatSession, saveChatSession, type ChatIssue, type ChatSession } from '../../lib/ai/chatSession'
import { useChatSession } from '../../lib/ai/useChatSession'
import { useChatFollow } from '../../lib/ai/useChatFollow'
import { useChatUndo } from '../../lib/ai/useChatUndo'
import { contractVersion, sourceReference, sourceReferenceSchema, type DecisionRef, type RecoveryCard, type RecoveryChoice, type CompareEdit, type PortfolioMessage, type SourceReference } from '../../../shared/ai/contracts'
import { createChatTrace, homeChat, type ChatTrace, type TurnTrace } from '../../lib/ai/chatTrace'
import { auditIntent, type AuditIntent } from '../../lib/ai/replyAudit'
import { useGuideActivity } from '../../lib/ai/guideActivity'
import HomeSkills from '../skills/HomeSkills'
import type { Study } from '../../../shared/ai/study'
import { preference, published, stepsFor, studyRequest } from '../../lib/ai/learning'
import { nextStep, useDiagnosisProgress, useStudy } from '../../lib/ai/useStudy'
import StudyPanel, { StudyCard } from './StudyPanel'
import ReplyProgress from './ReplyProgress'
import ToolCard from './ToolCard'
import { VerificationCard } from '../ai/Verification'
import ChatDecision from './ChatDecision'
import CopyReply from './CopyReply'
import ReplyStatus from './ReplyStatus'

const StreamingMarkdown = lazy(() => import('./StreamingMarkdown'))
const RagPractice = lazy(() => import('./RagPractice'))
const ReplyAudit = lazy(() => import('./ReplyAudit'))

// Plain text may appear before the Markdown chunk loads on the first request.
// Its length is counted once, even when Markdown subsequently takes its place.
function PlainReply({ trace, id, part, text }: { trace?: ChatTrace; id: string; part: number; text: string }) {
  useEffect(() => {
    if (text) trace?.committed(id, false, part, text.length)
  }, [trace, id, part, text])
  return <p>{text}</p>
}

const examples = [
  { label: '理解代码', text: '为什么两个点赞按钮会一起变？', icon: Lightbulb },
  { label: '动手验证', text: '打开图书馆引用实验', icon: FlaskConical },
  { label: '对照原文', text: '阿橘和教程分别怎样检索？', icon: GitCompare },
]

function RecoveryOptions({ card, index, disabled, choose }: {
  card: RecoveryCard
  index: ReturnType<typeof useReadingIndex>
  disabled: boolean
  choose: (choice: RecoveryChoice) => void
}) {
  if (index === undefined) return null
  const { path, anchor } = situations.restore
  if (index?.version !== card.version || !index.anchors[path]?.includes(anchor))
    return <small>暂时无法核对这组入口，请重新提问。</small>
  const options = <div className="recovery-options" role="group" aria-label="选择断线问题的目标">
    {(Object.keys(recoveryLabels) as RecoveryChoice['target'][]).map(target => target !== card.target &&
      <button type="button" key={target} disabled={disabled} onClick={() => choose({ target, version: card.version })}>
        {recoveryLabels[target]}
      </button>)}
  </div>
  return card.target === 'choose' ? options : <details className="recovery-change">
    <summary>换个目标，保留原问题</summary>
    {options}
  </details>
}

function PublicReplay() {
  const inspect = useContext(ExploreEntry)
  const { key } = useLocation()
  return <Link className="chat-replay" to={replyReplay.href} preventScrollReset state={{ insidePanel: key }}
    onClick={event => {
      if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey)
        inspect(event.currentTarget, 'replay')
    }}>
    <CirclePlay size={16} aria-hidden />看一次回复拆解 · 公开回放
  </Link>
}

const prompts = [
  { text: '有哪些值得一读的文章？', icon: BookOpen },
  { text: 'Jay 做过哪些有趣的项目？', icon: FolderGit2 },
  { text: '介绍一下 Jay', icon: UserRound },
]

function studyReferences(plan: Study, version?: string) {
  return stepsFor(plan).map(({ article, anchor }) => ({ path: studyPath(article.path) + '/', anchor, version }))
}

const ChatWorkspace = () => {
  const [trace] = useState(createChatTrace)
  const [audit, setAudit] = useState<{ intent: AuditIntent; target?: TurnTrace }>()
  const auditButton = useRef<HTMLButtonElement>(null)
  const inspect = useContext(ExploreEntry)
  const activeId = useSyncExternalStore(trace.subscribe, trace.activeId, trace.activeId)
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    const forget = () => { trace.clear(); setAudit(undefined) }
    window.addEventListener('pagehide', forget)
    return () => {
      window.removeEventListener('pagehide', forget)
      trace.clear()
    }
  }, [trace])
  const transport = useMemo(() => createChatTransport('/api/chat', {}, trace), [trace])
  const saved = useRef(emptyChatSession)
  const [privateChat, setPrivate] = useState(false)
  const [storageError, setStorageError] = useState('')
  const persist = useCallback((next: ChatSession, snapshot: PortfolioMessage[]) => {
    const saved = saveChatSession(next, snapshot)
    if (saved !== undefined) setStorageError(saved ? '' : '浏览器未能保存最新内容，刷新前请复制需要保留的文字。')
  }, [])
  const study = useStudy(privateChat)
  const completion = useDiagnosisProgress(privateChat)
  const [practice, setPractice] = useState<Study>()
  const [preview, setPreview] = useState<Study>()
  const currentPlan = study.progress?.plan
  const openStudy = (path?: string) => {
    const article = path && published(path)
    setPreview(article ? preference(article.path) : currentPlan ?? preference('/posts/js_core/closure'))
  }
  useEffect(() => { setPrivate(isPrivateChat()) }, [])
  const [session, setSession] = useState(emptyChatSession)
  const [retrySnapshot, setRetrySnapshot] = useState<PortfolioMessage[]>()
  const attempt = useRef<{ id: string; previous?: PortfolioMessage[]; issue?: ChatIssue; stopped?: boolean } | undefined>(undefined)
  const [directExperiment, setDirectExperiment] = useState<string>()
  const [suggestion, setSuggestion] = useState<{ text: string; standalone: boolean }>()
  const replaceReference = suggestion?.standalone && session.reference
  const updateSession = useCallback((next: ChatSession, snapshot?: PortfolioMessage[]) => {
    saved.current = next
    setSession(next)
    if (snapshot) persist(next, snapshot)
  }, [persist])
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
      if (!issue && result.message.metadata?.direct && !result.message.metadata.comparison && result.message.metadata.verification) setDirectExperiment(result.message.id)
      const snapshot = issue && current.previous ? current.previous : result.messages
      if (issue && current.previous) setMessages(snapshot)
      const issues = { ...saved.current.issues }
      if (issue) issues[current.id] = issue
      else delete issues[current.id]
      setRetrySnapshot(undefined)
      updateSession({ ...saved.current, pending: undefined, issues }, snapshot)
    },
  })
  const [notice, setNotice] = useState('')
  const [resetting, setResetting] = useState(false)
  const mounted = useRef(true)
  const log = useRef<HTMLDivElement>(null)
  const focusAfterReset = useRef(false)
  const busy = !!session.pending || status === 'submitted' || status === 'streaming'
  const displayed = retrySnapshot ?? messages
  const conversation = displayed.length > 0
  const turns = chatTurns(displayed)
  const readingIndex = useReadingIndex(!!preview || displayed.some(m => !!m.metadata?.recovery || !!m.metadata?.comparison || !!m.metadata?.decision || !!m.metadata?.verification || !!m.metadata?.study || m.parts.some(p => p.type === 'tool-recommendArticles')))
  const lastQuestionId = turns[turns.length - 1]?.question.id
  const lastReply = displayed.slice().reverse().find(message => message.role === 'assistant')
  useEffect(() => {
    const latest = turns.at(-1)
    if (!busy && latest && lastReply && latest.replies.includes(lastReply) &&
      !lastReply.parts.some(part => part.type === 'text') &&
      lastReply.parts.some(part => part.type.startsWith('tool-'))) trace.committed(latest.question.id, true)
  }, [busy, lastReply, turns, trace])
  const input = session.draft
  useKeyboardViewport(form, '.site-layout-ask')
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
  const placeholder = session.reference ? '围绕这一节提问…'
    : conversation ? '继续提问…' : welcome
  const { textarea, onKeyDown } = useComposer(input, placeholder)
  // Focusing a textarea can leave the send button outside WebKit's scrollport.
  // Reveal the whole form after a shortcut, a draft choice or a keyboard resize.
  useLayoutEffect(() => {
    const composer = form.current
    if (!focused || !composer) return
    let frame = 0
    const reveal = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (document.activeElement !== textarea.current) return
        const options = { block: 'nearest', behavior: 'instant' } as const
        composer.previousElementSibling?.scrollIntoView(options)
        composer.scrollIntoView(options)
      })
    }
    const resize = new ResizeObserver(reveal)
    resize.observe(composer)
    window.visualViewport?.addEventListener('resize', reveal)
    return () => {
      resize.disconnect()
      window.visualViewport?.removeEventListener('resize', reveal)
      cancelAnimationFrame(frame)
    }
  }, [focused, suggestion, session.reference, textarea])
  const sendLabel = busy ? '停止生成' : '发送'

  const stopChat = useCallback(() => { void stop() }, [stop])
  const { ready } = useChatSession({ session, displayed, onRestore: setMessages, onSession: updateSession, onSave: persist, onStop: stopChat })
  const { showLatest, scrollToLatest, resumeFollow, onScroll, getPosition, restorePosition } = useChatFollow(log, lastQuestionId)
  const [decision, setDecision] = useState<'privacy' | 'draft'>()
  const { undo, setUndo, undoButton } = useChatUndo(!!decision)
  const privacyButton = useRef<HTMLButtonElement>(null)
  const hasContent = conversation || !!input || !!session.reference
  const draftConflict = !!input && !!undo?.session.draft && input !== undo.session.draft
  const closeDecision = useCallback((returnFocus: boolean) => {
    if (returnFocus) (decision === 'draft' ? undoButton : privacyButton).current?.focus({ preventScroll: true })
    setDecision(undefined)
  }, [decision, undoButton])

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false; attempt.current = undefined }
  }, [])

  useEffect(() => {
    if (!resetting && focusAfterReset.current) {
      focusAfterReset.current = false
      textarea.current?.focus()
    }
  }, [resetting, messages, textarea])

  const actions = useRef<{ suggest: (text: string, standalone?: boolean) => void; readReply: () => string | undefined }>(null)
  const location = useLocation()
  const navigate = useNavigate()
  useEffect(() => {
    const state: unknown = location.state
    if (!ready || !state || typeof state !== 'object') return
    const askCross = 'askCrossReference' in state && state.askCrossReference === true
    if (askCross || ('askLookup' in state && state.askLookup === true)) {
      actions.current?.suggest(askCross ? '阿橘补查时，模型判断和始终查找有什么区别？' : '为什么换个语序，阿橘就多调了一次模型？', true)
      void navigate(askPath, { replace: true, state: null, preventScrollReset: true })
      return
    }
    if ('articleQuery' in state && typeof state.articleQuery === 'string') {
      const query = state.articleQuery.trim()
      const question = situation(query) || requestedTopic(query) || explainedTopic(query) || ragOverview(query) || comparesSiteRetrieval(query) ? query : '有哪些关于' + query + '的文章？'
      if (query && question.length <= 2000) actions.current?.suggest(question)
      void navigate(askPath, { replace: true, state: null, preventScrollReset: true })
      return
    }
    if ('showStudy' in state && state.showStudy === true) {
      setPreview(currentPlan ?? preference('/posts/js_core/closure'))
      void navigate(askPath, { replace: true, state: null, preventScrollReset: true })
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
    void navigate(askPath, { replace: true, state: null, preventScrollReset: true })
  }, [location.state, navigate, ready, updateSession, currentPlan, textarea])

  const fillDraft = (text: string, standalone = false) => {
    setSuggestion(undefined)
    const topic = standalone ? { reference: undefined, newTopic: true } : {}
    updateSession({ ...saved.current, ...topic, draft: text }, displayed)
    textarea.current?.focus()
  }
  const suggest = (text: string, standalone = false) => {
    if ((input && input !== text) || (standalone && saved.current.reference)) {
      setSuggestion({ text, standalone })
      textarea.current?.focus()
    } else fillDraft(text, standalone)
  }
  // Borrow the existing bubble only while it belongs to the observed attempt.
  // A failed retry can put a different answer back under the same question.
  const restored = !!retrySnapshot || !!(activeId && session.issues[activeId] && trace.snapshot()?.retry)
  useLayoutEffect(() => {
    actions.current = {
      suggest,
      readReply() {
        if (restored || !activeId || trace.activeId() !== activeId || lastQuestionId !== activeId) return
        const parts = turns.at(-1)?.replies.flatMap(reply => reply.parts.filter(part => part.type === 'text'))
        // Parallel text parts need not be in arrival order.
        return parts?.length === 1 ? parts[0].text : undefined
      },
    }
  })
  useEffect(() => {
    if (form.current) return homeChat.mount({ trace, form: form.current, conversation,
      suggest: text => actions.current?.suggest(text), readReply: () => actions.current?.readReply() })
  }, [trace, conversation])
  const selectSource = ({ title, heading, ...ref }: SourceReference & { title: string; heading?: string }) => {
    updateSession({ ...saved.current, reference: { ...sourceReference(ref), title, heading } }, displayed)
    textarea.current?.focus()
  }

  const submit = (text: string, correction?: DecisionRef | CompareEdit | RecoveryChoice) => {
    if (!ready || busy || resetting || attempt.current || !text.trim()) return
    setDecision(undefined)
    const { reference, newTopic } = saved.current
    // Inspect the last attempt before source resolution or trace.begin can replace it.
    // Keep this view outside useChat, session storage and the next model's history.
    const intent = !correction && auditIntent(text)
    if (intent) {
      const target = trace.activeId() === lastQuestionId && trace.snapshot()
      setAudit({ intent, target: target && target.outcome ? target : undefined })
      setSuggestion(undefined)
      updateSession({ ...saved.current, draft: '' }, displayed)
      textarea.current?.blur()
      return
    }
    setAudit(undefined)
    const metadata = correction ? { contractVersion, newTopic: true,
      ...('target' in correction ? { redirectGoal: correction } : 'picks' in correction ? { reselect: correction } : { correction }) }
      : { contractVersion, newTopic, reference: reference && sourceReference(reference) }
    const question: PortfolioMessage = { id: generateId(), role: 'user', metadata, parts: [{ type: 'text', text: text.trim() }] }
    const previous = !newTopic && lastReply ? lastReply.metadata?.references ?? messageArticles(lastReply) : undefined
    const previousPlan = newTopic || reference ? undefined : lastReply?.metadata?.study
    const focus = reference ? studyKeyFor(reference.path, reference.anchor) : previousPlan?.target
      ?? (previous?.length === 1 ? studyKeyFor(previous[0].path, previous[0].anchor) : undefined)
    const request = !correction && studyRequest(text.trim(), focus, currentPlan, previousPlan)
    if (request) {
      const { plan, intent } = request
      const next = plan && nextStep(plan, study.progress)
      const answer = !plan ? (intent === 'resume' ? '还没有开始的路线。可以先选一个学习目标。'
        : '你想学哪一部分？可以从本站已发布的文章里选一个目标。')
        : plan.topic === 'diagnosis' ? '拿一条图书馆回答试试。先猜哪里会出错，再动手改编号，最后换一组资料自己判断。'
        : intent === 'resume' ? next ? '上次的路线可以从《' + next.article.title + '》继续。' : '这条路线已完成。可以复习，或选择新的目标。'
          : intent === 'related' ? '可以沿着这条线索继续读，留意每一步之间的联系。'
            : plan.topic === 'ssr' ? '看见商品时，为什么还点不了加号？可以在首屏实验里试试。'
            : plan.topic === 'nextTick' ? '同步连加三次，先猜一下 DOM 会更新几次。'
            : plan.target === '/posts/vue' ? '学 Vue，可以先弄懂一件事。改了一个值，页面为什么会跟着变？'
              : plan.practice ? '先动手验证，再回看原理。' : plan.level === 'beginner' ? '从基础开始，每一步只读一个重点。' : '从目标章节开始，再看关联应用。'
      const reply: PortfolioMessage = {
        id: generateId(), role: 'assistant', parts: [{ type: 'text', text: answer }],
        metadata: { contractVersion, direct: true, continued: false, localStudy: true, study: plan,
          references: plan ? studyReferences(plan, readingIndex?.version) : [] },
      }
      const snapshot = [...messages, { ...question, metadata: { contractVersion, localStudy: true } }, reply]
      trace.clear()
      setMessages(snapshot)
      setSuggestion(undefined)
      setUndo(undefined)
      clearError()
      resumeFollow()
      updateSession({ ...saved.current, draft: '', reference: undefined, newTopic: false }, snapshot)
      if (matchMedia('(pointer: coarse)').matches) textarea.current?.blur()
      else textarea.current?.focus()
      return
    }
    trace.begin(question.id, text.trim().length, false)
    attempt.current = { id: question.id }
    setSuggestion(undefined)
    resumeFollow()
    if (matchMedia('(pointer: coarse)').matches) textarea.current?.blur()
    else textarea.current?.focus()
    setUndo(undefined)
    setNotice('')
    clearError()
    updateSession({ ...saved.current, ...(correction ? {} : { draft: '', reference: undefined, newTopic: false }),
      pending: question.id }, [...messages, question])
    void sendMessage(question)
  }

  const retry = (questionId: string) => {
    if (attempt.current || busy || resetting) return
    const previous = messages.some((message, index) => message.id === questionId && messages[index + 1]?.role === 'assistant') ? messages : undefined
    const question = messages.find(item => item.id === questionId)
    setAudit(undefined)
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
    const position = getPosition()
    focusAfterReset.current = !matchMedia('(pointer: coarse)').matches
    trace.clear()
    setAudit(undefined)
    setResetting(true)
    attempt.current = undefined
    setSuggestion(undefined)
    try {
      await stop()
      if (!mounted.current) return
      setUndo({ messages: displayed, session: undoSession, position })
      setMessages([])
      setRetrySnapshot(undefined)
      clearError()
      setNotice('新对话已开始，可撤销')
      updateSession(emptyChatSession, [])
      scrollToLatest()
    } finally {
      if (mounted.current) setResetting(false)
    }
  }

  const restoreChat = (draft: string) => {
    if (!undo) return
    setAudit(undefined)
    setDecision(undefined)
    setSuggestion(undefined)
    restorePosition(undo.position)
    setMessages(undo.messages)
    updateSession({ ...undo.session, draft }, undo.messages)
    setUndo(undefined)
    setNotice('已恢复上一段对话')
    if (!matchMedia('(pointer: coarse)').matches) textarea.current?.focus({ preventScroll: true })
  }

  const togglePrivacy = () => {
    const enabled = !privateChat
    closeDecision(true)
    const changed = setPrivateChat(enabled)
    if (!changed && !enabled) {
      setStorageError('浏览器无法恢复保存，仍在使用临时对话。')
      return
    }
    setUndo(undefined)
    setPrivate(enabled)
    setStorageError(changed ? '' : '已停止写入，浏览器未能确认旧记录已清除或临时设置已保存。')
    if (!enabled) persist(saved.current, displayed)
    setNotice(enabled ? '已切换到临时对话' : '已切换到本页保存')
  }

  const adjustPlan = (id: string, plan: Study) => {
    if (busy || resetting) return
    const snapshot = messages.map(message => message.id === id && message.metadata?.localStudy
      ? { ...message, metadata: { ...message.metadata, study: plan, references: studyReferences(plan, readingIndex?.version) } }
      : message)
    setMessages(snapshot)
    updateSession(saved.current, snapshot)
    setNotice('已调整学习路线')
  }

  const PrivacyIcon = storageError ? ShieldAlert : privateChat ? ShieldOff : ShieldCheck
  const firstReply = displayed.find(message => message.role === 'assistant')
  const observe = <>
    {!busy && <button type="button" ref={auditButton} className="inspect-reply" aria-expanded={!!audit?.target}
      onClick={() => {
        const target = trace.snapshot()
        setAudit(!audit && target?.outcome ? { intent: 'route', target } : undefined)
      }}>这次怎么答的</button>}
    <button type="button" className="inspect-reply" onClick={event =>
    inspect(event.currentTarget, undefined, { kind: 'observe', target: { kind: 'trace', view: 'stream' } })}>
    <Layers size={15} aria-hidden />{busy ? '观察这次回复' : '拆开这条回复'}
    </button>
  </>
  return <section id="explore=reply" className={`chat-workspace${conversation ? ' is-conversation' : ''}`} aria-label="Jay 的数字助手">
    <div className="chat-body">
      {!displayed.length && <div className="chat-welcome">
        <h1>问阿橘</h1>
        <p>读文章时，选一句问我。也可以一起动手验证。</p>
      </div>}
      <div className={`chat-log${displayed.length ? ' has-messages' : ''}`} ref={log} role="log" aria-label="对话记录" aria-live="off" onScroll={onScroll}>
        {turns.map(({ question, replies }) => {
          const issue = session.issues[question.id]
          const questionText = question.parts.flatMap(part => part.type === 'text' ? [part.text] : []).join('\n')
          const streaming = session.pending === question.id && !retrySnapshot
          return <div key={question.id} data-chat-turn={question.id}>
            <div className="chat-question">
              <button type="button" className="edit-question" aria-label="编辑后重问" title="编辑后重问"
                disabled={busy || resetting} onClick={() => suggest(questionText)}><Pencil size={16} aria-hidden /></button>
              <article className="chat-message chat-message-user" aria-label="你的消息">
                <span className="sr-only">你</span>
                <p className="chat-user-text">{questionText}</p>
              </article>
            </div>
            {replies.map(message => {
              const observer = !restored && activeId === question.id ? trace : undefined
              const text = message.parts.flatMap(part => part.type === 'text' ? [part.text] : []).join('\n')
              const sources = messageArticles(message)
              const comparison = message.metadata?.comparison
              const evidence = message.metadata?.references?.map((ref, i) => {
                const source = sources?.[i]
                return source && ref.path === source.path && ref.anchor === source.anchor && source.version === ref.version && source.chunkId === ref.chunkId
                  && publicSource(source, readingIndex) ? source : undefined
              })
              const experiment = !streaming && message.metadata?.verification &&
                <VerificationCard reference={message.metadata.verification} source={message.metadata.references?.[0]}
                  originalQuestion={questionText} index={readingIndex} auto={directExperiment === message.id} />
              const plan = message.metadata?.localStudy && message.metadata.study
              const steps = plan ? stepsFor(plan) : []
              const copy = [text, ...steps.map(({ article, reason, task }, i) => (i + 1) + '. ' + article.title + ' · ' + (reason || task))].join('\n')
              return <article key={message.id} className="chat-message chat-message-assistant" aria-label="助手回复">
                {message === firstReply && <div className="reply-byline"><span aria-hidden="true" />阿橘</div>}
                {message.parts.map((part, index) => ({ part, index })).sort((a, b) =>
                  Number(b.part.type === 'text') - Number(a.part.type === 'text')).map(({ part, index }) => part.type === 'text'
                  ? <Suspense key={index} fallback={<PlainReply trace={observer} id={question.id} part={index} text={part.text}/>}>
                    <StreamingMarkdown evidence={evidence} links={comparison && compareLinks(comparison, readingIndex)} text={part.text} part={index} trace={observer} questionId={question.id} final={!streaming} />
                    {/* Keep the evidence controls in the same layout as the formatted answer, even on a cold load. */}
                    {!streaming && comparison && index === message.parts.findIndex(p => p.type === 'text') &&
                      <>
                        <ComparisonEvidence card={comparison} index={readingIndex}
                          disabled={busy || resetting} retry={edit => submit(questionText, edit)} />
                        {experiment}
                      </>}
                    {!streaming && message.metadata?.decision && index === message.parts.findIndex(p => p.type === 'text') &&
                      <DecisionEvidence card={message.metadata.decision} index={readingIndex}
                        disabled={busy || resetting} retry={ref => submit(questionText, ref)} />}
                  </Suspense>
                  : <ToolCard key={index} onStudy={openStudy} index={readingIndex} part={part} pending={streaming} onReference={selectSource} />)}
                {!streaming && message.metadata?.recovery && <RecoveryOptions card={message.metadata.recovery}
                  index={readingIndex} disabled={busy || resetting} choose={choice => submit(questionText, choice)} />}
                {!comparison && experiment}
                {message.metadata?.localStudy && (plan && steps.length
                  ? <StudyCard plan={plan} study={study} index={readingIndex} onReference={selectSource} edit={setPreview} messageId={message.id}
                      practice={setPractice} confirmed={!!completion.progress}
                      disabled={busy || resetting} apply={value => adjustPlan(message.id, value)} />
                  : <button type="button" onClick={() => openStudy()}>选择学习目标</button>)}
                {!streaming && <div className="reply-actions">
                  {message.metadata?.direct && <details className="reply-source" data-reading={message.id}>
                    <summary><BookOpen size={15} aria-hidden />站内资料<ChevronDown size={14} aria-hidden /></summary>
                    <div><span>{message.metadata.localStudy ? '本地规划 · 未调用模型' : '站内直达 · 未调用模型'}</span>
                      {steps.length > 0 && <p>{steps.map(step => '《' + step.article.title + '》').join('、')}</p>}
                      {sources?.filter(source => publicSource(source, readingIndex)).map(source =>
                        <p key={source.path + source.anchor}>{source.title}{source.heading && ' · ' + source.heading}</p>)}
                    </div>
                  </details>}
                  {copy && <CopyReply text={copy} />}
                  {activeId === question.id && message === lastReply && !busy && !issue && observe}
                </div>}
              </article>
            })}
            {ready && !activeId && !busy && !issue && question.id === lastQuestionId && replies.length > 0 &&
              !replies.at(-1)?.metadata?.localStudy && <div className="chat-replay-note">
                <span>这条回复的处理过程没有保存。</span><PublicReplay />
              </div>}
            {issue && <ReplyStatus issue={issue} onRetry={!busy && lastQuestionId === question.id ? () => retry(question.id) : undefined} />}
            {activeId === question.id && (busy || issue) && observe}
            {activeId === question.id && audit?.target && <Suspense fallback={<p>正在读取本轮记录…</p>}>
              <ReplyAudit key={audit.target.turn + audit.intent} trace={audit.target} recorder={trace} intent={audit.intent}
                close={() => { setAudit(undefined); auditButton.current?.focus() }} />
            </Suspense>}
          </div>
        })}
        {busy && <ReplyProgress trace={trace} />}
      </div>
      {showLatest && <button className="chat-latest" type="button" aria-label="回到最新消息" onClick={scrollToLatest}><ArrowDown size={18} aria-hidden /></button>}
    </div>
    <div className="chat-input-area">
      {audit && !audit.target && <div role="status" className="draft-context">
        <span>本页没有这条回复的观测记录，无法核实。请先在这里提问。</span>
        <button type="button" aria-label="收起说明" onClick={() => setAudit(undefined)}><X size={16} aria-hidden /></button>
      </div>}
      {session.reference && <div className="draft-context">
        <BookOpen size={16} aria-hidden />
        <span title={session.reference.title + (session.reference.heading ? ' · ' + session.reference.heading : '')}>
          围绕《{session.reference.title}》{session.reference.heading}
        </span>
        <button type="button" aria-label="移除引用" onClick={() => {
          updateSession({ ...saved.current, reference: undefined, newTopic: true }, displayed)
          textarea.current?.focus()
        }}><X size={16} aria-hidden /></button>
      </div>}
      {suggestion && <div className="draft-choice" role="group" aria-label="保留当前草稿">
        <span>{replaceReference ? '移除当前引用，改问' : '已有草稿，要加入'}「{suggestion.text}」吗？</span>
        {!replaceReference && <button type="button" disabled={input.length + suggestion.text.length >= 2000}
          onClick={() => fillDraft(input + '\n' + suggestion.text)}>追加</button>}
        <button type="button" onClick={() => fillDraft(suggestion.text, suggestion.standalone)}>替换</button>
        <button type="button" onClick={() => { setSuggestion(undefined); textarea.current?.focus() }}>保留原文</button>
      </div>}
      <form ref={form} className="chat-composer" onSubmit={event => { event.preventDefault(); submit(input) }}>
        <label className="sr-only" htmlFor="chat-input">向 Jay 的助手提问</label>
        <textarea ref={textarea} id="chat-input" value={input} placeholder={placeholder}
          onFocus={() => { setFocused(true); setDecision(undefined) }} onBlur={() => setFocused(false)}
          onChange={event => updateSession({ ...saved.current, draft: event.target.value }, displayed)}
          rows={1} maxLength={2000} disabled={!ready || resetting} aria-describedby="chat-input-hint chat-disclosure" onKeyDown={onKeyDown} />
        <span className="sr-only" id="chat-input-hint">电脑按 Enter 发送，Shift + Enter 换行。手机点发送按钮。</span>
        {input.length >= 1800 && <span className="draft-count">{input.length}/2000</span>}
        <div className="chat-composer-footer">
          {conversation && <button className="chat-new" type="button" disabled={!ready || resetting} onClick={() => { void startNewChat() }}>
            <SquarePen size={16} aria-hidden />新对话
          </button>}
          {undo && <button className="chat-undo-button" ref={undoButton} type="button"
            aria-expanded={draftConflict ? decision === 'draft' : undefined}
            aria-controls={decision === 'draft' ? 'chat-decision' : undefined} onClick={() => {
            if (draftConflict) setDecision(decision === 'draft' ? undefined : 'draft')
            else restoreChat(input || undo.session.draft)
          }}><Undo2 size={16} aria-hidden />撤销新建</button>}
          <button className="chat-privacy" ref={privacyButton} type="button" data-private={privateChat}
            aria-expanded={hasContent || undo ? decision === 'privacy' : undefined}
            aria-controls={decision === 'privacy' ? 'chat-decision' : undefined}
            aria-describedby="chat-disclosure" disabled={!ready || resetting} onClick={() => {
              if (hasContent || undo) setDecision(decision === 'privacy' ? undefined : 'privacy')
              else togglePrivacy()
            }}>
            <PrivacyIcon size={16} aria-hidden />{privateChat ? '临时对话' : storageError ? '未保存' : '本页保存'}
          </button>
          <button className="chat-send" type={busy ? 'button' : 'submit'} aria-label={sendLabel} title={sendLabel}
            disabled={!busy && (!ready || resetting || !input.trim())} onClick={() => {
              if (!busy) return
              if (attempt.current) attempt.current.stopped = true
              void stop()
            }}>
            {busy ? <span className="chat-stop-icon" aria-hidden="true" /> : <ArrowUp size={22} aria-hidden />}
          </button>
        </div>
        {decision === 'privacy' && <ChatDecision key="privacy" close={closeDecision}
          decision={{ kind: 'privacy', enable: !privateChat, hasContent, hasUndo: !!undo, confirm: togglePrivacy }} />}
        {decision === 'draft' && undo && <ChatDecision key="draft" close={closeDecision}
          decision={{ kind: 'draft', previous: undo.session.draft, current: input, restore: restoreChat }} />}
      </form>
      <p id="chat-disclosure" className="chat-disclaimer">
        {storageError && <span role="alert">{storageError}</span>}
        {privateChat && '刷新或离开助手页后对话将消失。'}提问和上下文可能发给 AI，请勿填写隐私信息。
      </p>
      {!conversation && !session.reference && <div className="chat-examples" role="group" aria-label="试试这些问题">
        <div className="chat-examples-header">
          <span>选一句填入草稿</span>
          <PublicReplay />
        </div>
        {examples.map(({ text, label, icon: Icon }) =>
          <button type="button" key={text} disabled={!ready || resetting} onClick={() => suggest(text)}>
            <span><Icon size={16} aria-hidden /><span className="example-label">{label}</span></span>
            {text}
            <ArrowUpLeft size={15} aria-hidden />
          </button>)}
      </div>}
      {!conversation && <div className="chat-prompts" role="group" aria-label="快捷入口">
        {prompts.map(({ text, icon: Icon }) => <button type="button" key={text} disabled={!ready || resetting}
          onClick={() => suggest(text)}>
          <Icon size={16} aria-hidden />{text}
        </button>)}
      </div>}
      {!conversation && <HomeSkills />}
    </div>
    <span className="sr-only" role="status">{notice}</span>
    {practice && <Suspense fallback={<span role="status" className="sr-only">正在打开短练习…</span>}>
      <RagPractice plan={practice} completion={completion} index={readingIndex} close={() => setPractice(undefined)} suggest={suggest} />
    </Suspense>}
    {preview && <StudyPanel plan={preview} study={study} index={readingIndex} close={() => setPreview(undefined)} />}
  </section>
}
export default ChatWorkspace
