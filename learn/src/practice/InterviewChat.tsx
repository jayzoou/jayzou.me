import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { request, getError, read, remember } from './api'
import { MarkdownContent } from './MarkdownContent'

import { FocusForm, type Target } from './Recall'
import { labelHelp, verdicts, type Feedback } from './store'
type SessionSummary = { id: string; createdAt: number; updatedAt: number; revision: number; turns: number }
type InterviewSession = SessionSummary & {
  answer: string
  needsRegeneration: boolean
  paused: boolean
  messages: {
    role: 'user' | 'assistant'
    text: string
    endedAt?: number
    proof?: string
    limit?: number
    helped?: boolean
    feedback?: Feedback
    snapshot?: { title: string; version: number }
    source?: 'mock' | 'live'
  }[]
}
type ChatResult = { session: InterviewSession; sessions: SessionSummary[] }
const formatTime = (value: number) =>
  new Intl.DateTimeFormat('zh-CN', {
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(value)

export function InterviewChat({
  questionId,
  answer,
  open,
  disabled,
  close,
  helped,
  prompt,
  variant,
  mark,
  proof,
  recordId,
  lab,
  hint,
  source,
  live,
  active,
}: {
  close: () => void
  active: (open: boolean) => void
  prompt: string
  variant: boolean
  helped: boolean
  proof?: string
  recordId?: string
  lab?: string
  hint: string
  source?: string
  live: boolean
  mark: (target: Target) => Promise<void>
  questionId: string
  answer: string
  open: boolean
  disabled: boolean
}) {
  const id = useId()
  const basePath = `/api/questions/${questionId}/interviews`
  const [sessions, setSessions] = useState<SessionSummary[]>([])
  const [session, setSession] = useState<InterviewSession | null>(null)
  const draftKey = 'jay.interview.draft.' + questionId
  const [drafts, setDrafts] = useState<Record<string, string>>(() => read(draftKey, {}, true))
  useEffect(() => {
    remember(draftKey, drafts, true)
  }, [draftKey, drafts])
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [limit, setLimit] = useState(3)
  const [round, pick] = useState(0)
  const [help, recordHelp] = useState<Record<string, boolean>>(() => read(draftKey + '.help', {}, true))
  const [tip, showTip] = useState(false)
  const initialized = useRef(false)
  const loadVersion = useRef(0)
  const panel = useRef<HTMLElement>(null)
  const opening = session?.messages[0]
  const finished = Boolean(session?.paused || opening?.endedAt)
  const chosen = session ? Math.min(round || session.turns, session.turns) : 0
  const response = session?.messages[chosen * 2 - 1]
  const question = session?.messages[chosen * 2 - 2]
  const currentKey = session?.id + '.' + session?.turns
  const seen = Boolean(help[currentKey])
  const blocked = loading || busy || disabled
  const draft = session ? (drafts[session.id] ?? '') : ''

  const refresh = useCallback(async () => {
    const version = ++loadVersion.current
    setLoading(true)
    setError('')
    try {
      const result = await request<{ sessions: SessionSummary[] }>(basePath)
      const activeId =
        result.sessions.find((item) => item.id === (session?.id ?? read(draftKey + '.selected', '', true)))?.id ??
        result.sessions[0]?.id
      const current = activeId
        ? (await request<{ session: InterviewSession }>(`${basePath}/${activeId}`)).session
        : null
      if (version !== loadVersion.current) return
      setSessions(result.sessions)
      setSession(current)
    } catch (failure) {
      if (version === loadVersion.current) setError(getError(failure))
    } finally {
      if (version === loadVersion.current) setLoading(false)
    }
  }, [basePath, session?.id, draftKey])
  useEffect(
    () => () => {
      loadVersion.current++
      initialized.current = false
    },
    [],
  )
  useEffect(() => {
    if (open && !initialized.current) {
      initialized.current = true
      void refresh()
    }
  }, [open, refresh])
  useEffect(() => {
    if (open && session) remember(draftKey + '.selected', session.id, true)
    if (open && panel.current) {
      panel.current.scrollTop = 0
      if (!matchMedia('(max-width:760px)').matches) panel.current.scrollIntoView({ block: 'start' })
    }
    showTip(false)
  }, [open, session, draftKey])

  async function selectSession(sessionId: string) {
    const version = ++loadVersion.current
    setLoading(true)
    setError('')
    try {
      const result = await request<{ session: InterviewSession }>(`${basePath}/${sessionId}`)
      if (version === loadVersion.current) {
        pick(0)
        setSession(result.session)
      }
    } catch (failure) {
      if (version === loadVersion.current) setError(getError(failure))
    } finally {
      if (version === loadVersion.current) setLoading(false)
    }
  }

  async function startChat() {
    if (blocked || !answer.trim()) return
    setBusy(true)
    setError('')
    try {
      const result = await request<ChatResult>(basePath, 'POST', { answer, limit, helped, prompt, variant, proof, recordId })
      pick(0)
      active(true)
      setSessions(result.sessions)
      setSession(result.session)
    } catch (failure) {
      setError(getError(failure))
    } finally {
      setBusy(false)
    }
  }

  async function sendAnswer(event: FormEvent) {
    event.preventDefault()
    const message = draft.trim()
    if (blocked || !session || session.needsRegeneration || !message) return
    setBusy(true)
    setError('')
    try {
      const result = await request<ChatResult>(`${basePath}/${session.id}`, 'POST', {
        message,
        helped: seen,
        expectedRevision: session.revision,
      })
      setSessions(result.sessions)
      setSession(result.session)
      pick(0)
      setDrafts((previous) => ({ ...previous, [session.id]: '' }))
    } catch (failure) {
      setError(getError(failure))
    } finally {
      setBusy(false)
    }
  }

  async function manageSession(action: 'regenerate' | 'finish' | 'continue' | 'assess' | 'retry') {
    if (blocked || !session) return
    setBusy(true)
    setError('')
    try {
      const result = await request<ChatResult>(`${basePath}/${session.id}/${action}`, 'POST', {
        turn: chosen,
        expectedRevision: session.revision,
      })
      setSessions(result.sessions)
      setSession(result.session)
      if (action === 'retry' || action === 'continue') {
        pick(0)
        active(true)
      }
      if (action === 'finish') active(false)
    } catch (failure) {
      setError(getError(failure))
    } finally {
      setBusy(false)
    }
  }
  if (!open) return null
  return (
    <section
      className="interview-panel"
      id={`interview-panel-${questionId}`}
      aria-labelledby={`${id}-heading`}
      ref={panel}
    >
      <div className="round-heading between">
        <button className="quiet" onClick={close}>
          返回作答
        </button>
        <strong className="mint" id={id + '-heading'}>
          {session
            ? finished
              ? '面试复盘 · ' + session.turns + ' 轮'
              : '第 ' +
                (session.turns + 1) +
                (opening?.limit && session.turns < opening.limit ? ' / ' + opening.limit : '') +
                ' 问'
            : '面试官追问'}
        </strong>
        <button className="quiet" disabled={blocked} onClick={() => refresh()}>
          刷新记录
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {loading && <p role="status">正在读取面试记录…</p>}
      {session && !loading && (
        <>
          {finished ? (
            <section className="recap">
              <h3>{opening?.endedAt ? '面试复盘 · 已结束' : '本轮完成 · 已回答 ' + session.turns + ' 次追问'}</h3>
              {session.turns === 0 ? (
                <p>还没有作答，这次没有可复盘的回答。</p>
              ) : (
                <>
                  <p className="muted">
                    {opening?.snapshot?.title} · {session.turns} 轮回答 ·{' '}
                    {session.messages.filter((m) => m.role === 'user' && m.helped).length} 轮用过提示
                  </p>
                  <div className="p-actions">
                    {Array.from({ length: session.turns }, (_, i) => (
                      <button className="outline" key={i} aria-pressed={chosen === i + 1} onClick={() => pick(i + 1)}>
                        第 {i + 1} 问{session.messages[2 * i + 1].helped ? ' · 有提示' : ''}
                      </button>
                    ))}
                  </div>
                  {question && response && (
                    <div className="round-review" key={session.id + ':' + chosen}>
                      <p className="mint">面试官</p>
                      <MarkdownContent>{question.text}</MarkdownContent>
                      <small>我的原话 · {labelHelp(response.helped)}</small>
                      <blockquote>{response.text}</blockquote>
                      {response.feedback ? (
                        <div className="p-feedback">
                          {response.feedback.verdict && <b>{verdicts[response.feedback.verdict]}</b>}
                          {response.feedback.source === 'mock' && <small>离线示例，未判分</small>}
                          <MarkdownContent>{response.feedback.text}</MarkdownContent>
                        </div>
                      ) : (
                        <button className="inline-link" disabled={blocked} onClick={() => manageSession('assess')}>
                          检查这一问
                        </button>
                      )}
                      {source && /^https?:\/\//i.test(source) && (
                        <a className="inline-link" href={source} target="_blank" rel="noreferrer">
                          查看原始资料
                        </a>
                      )}
                      {opening?.proof ? (
                        <p className="p-feedback">面试时的实验记录 · {opening.proof}</p>
                      ) : lab ? (
                        <p className="p-muted">这次没有实验记录，项目结论待验证。</p>
                      ) : null}
                      <div className="p-actions">
                        <button className="outline" disabled={blocked} onClick={() => manageSession('retry')}>
                          重答这一问
                        </button>
                        {lab && (
                          <a className="inline-link" href={lab}>
                            回到实验复测
                          </a>
                        )}
                      </div>
                      <details className="p-notes">
                        <summary>标出薄弱点，安排复练</summary>
                        <FocusForm
                          quote={response.text}
                          initial={{
                            prompt: question.text.slice(0, 2000),
                            issue: '第 ' + chosen + ' 问 · 「' + response.text.slice(0, 1500) + '」',
                            basis: opening?.proof || '',
                          }}
                          save={mark}
                          disabled={blocked}
                        />
                      </details>
                    </div>
                  )}
                </>
              )}
              {session.paused && !opening?.endedAt && (
                <div className="p-actions">
                  <button className="outline" disabled={blocked} onClick={() => manageSession('continue')}>
                    再追问一轮
                  </button>
                  <button className="quiet" disabled={blocked} onClick={() => manageSession('finish')}>
                    结束面试
                  </button>
                </div>
              )}
            </section>
          ) : (
            <>
              <div className="current-round">
                {session.messages.at(-1)?.source === 'mock' && <small>离线示例</small>}
                <MarkdownContent>{session.messages.at(-1)!.text}</MarkdownContent>
              </div>
              {session.needsRegeneration && <p role="status">这条追问可能未生成完整，请重新生成后继续回答。</p>}
              <form className="follow-up-form" onSubmit={sendAnswer}>
                <label htmlFor={id + '-answer'}>回答面试官</label>
                <textarea
                  id={id + '-answer'}
                  rows={4}
                  maxLength={8000}
                  disabled={blocked}
                  value={draft}
                  onChange={(event) => setDrafts({ ...drafts, [session.id]: event.target.value })}
                  placeholder="写下你的判断和依据"
                />
                <div className="p-actions">
                  <button className="primary" disabled={blocked || session.needsRegeneration || !draft.trim()}>
                    提交回答
                  </button>
                  <button
                    type="button"
                    className="quiet"
                    aria-pressed={tip}
                    onClick={() => {
                      showTip(!tip)
                      const next = { ...help, [currentKey]: true }
                      recordHelp(next)
                      remember(draftKey + '.help', next, true)
                    }}
                  >
                    需要提示
                  </button>
                  <button type="button" className="quiet" disabled={blocked} onClick={() => manageSession('finish')}>
                    结束面试
                  </button>
                </div>
                {tip && <p className="p-feedback">{hint}</p>}
                <button type="button" className="quiet" disabled={blocked} onClick={() => manageSession('regenerate')}>
                  重新生成追问
                </button>
              </form>
            </>
          )}
          <details className="interview-context" key={session.id + '-' + session.revision}>
            <summary>初始回答与对话记录 · {session.turns} 轮</summary>
            <small>
              {opening?.snapshot?.title} · {labelHelp(opening?.helped)}
            </small>
            <MarkdownContent>{session.answer}</MarkdownContent>
            <ol className="interview-messages" aria-label="面试问答记录">
              {session.messages.map((message, i) => (
                <li className={'interview-message interview-message--' + message.role} key={i}>
                  <small>{message.role === 'user' ? '你 · ' + labelHelp(message.helped) : '面试官'}</small>
                  <MarkdownContent>{message.text}</MarkdownContent>
                </li>
              ))}
            </ol>
          </details>
        </>
      )}
      {busy && <p role="status">正在处理…</p>}
      {sessions.length > 0 && (
        <label>
          聊天记录（{sessions.length}）
          <select
            className="interview-select"
            value={session?.id ?? ''}
            disabled={blocked}
            onChange={(e) => selectSession(e.target.value)}
          >
            {!session && <option value="">请选择聊天</option>}
            {sessions.map((item, i) => (
              <option key={item.id} value={item.id}>
                第 {sessions.length - i} 次 · {formatTime(item.createdAt)} · {item.turns} 轮回答
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="new-chat">
        {live && <small>新开、继续追问或检查时，相关问答会发给已配置的模型。</small>}
        <p className="muted">{answer.trim() ? '新面试会从当前回答开始。' : '先写下回答，再开始新的面试。'}</p>
        <div className="p-actions">
          <select aria-label="面试轮数" value={limit} onChange={(e) => setLimit(Number(e.target.value))}>
            <option value="1">只练一问</option>
            <option value="3">连续三问</option>
            <option value="0">自由追问</option>
          </select>
          <button className="primary" disabled={blocked || !answer.trim()} onClick={startChat}>
            新开聊天
          </button>
        </div>
      </div>
    </section>
  )
}
