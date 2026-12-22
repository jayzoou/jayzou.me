import { publicEdition } from '../edition'
import { projectPathFor, learningLinks } from '../../../shared/ai/learningLinks'
import { AnswerScope } from '../PracticeScope'
import { LessonReading } from '../ReadingLink'
import { canSaveRecords, readRecord, writeRecord, evidenceId, personalRecords } from '../records'
import { History } from '../RecordStatus'
import { definition, relation, resolveUnit, unitValue } from './links'
import { boardPath, planKey } from './plan'
import { UnitOptions } from './UnitOptions'
import { describe, practiceVariant, ragId, taskKey, variantGuide, type Result } from '../rag'
import { useEffect, useState } from 'react'
import { ArrowUpRight, CalendarClock, Check, Flag, Lightbulb, MessagesSquare, Pencil, Star } from 'lucide-react'
import { passed, proofSummary, streamKey, type StreamDraft } from '../studio/streamTrial'
import { getError, read, remember, request } from './api'
import {
  due,
  labelHelp,
  matchesCheck,
  moment,
  variantFor,
  areas,
  commit,
  day,
  getEntry,
  verdicts,
  type Action,
  type Assistant,
  type Entry,
  type Index,
  type Mode,
} from './store'
import { Timer, FeedbackDetail, RecordBook, FocusForm, type Target } from './Recall'
import { InterviewChat } from './InterviewChat'
import { MarkdownContent } from './MarkdownContent'

const criteria = [
  '闭卷解释原理',
  '手写代码或画流程',
  '实际运行并核对结果',
  '说明失败原因和替代做法',
  '连续回答三次追问',
]
type Props = {
  associate: string
  complete: () => void
  onPractice: () => void
  autoChat: boolean
  onChat: (open: boolean) => void
  blind: boolean
  setBlind: (blind: boolean) => void
  id: string
  mode: Index['aiMode']
  reload: () => void
  fromPlan: string
  review: boolean
  embedded: boolean
}
export function Editor(props: Props) {
  const [entry, set] = useState<Entry>()
  const [error, warn] = useState('')
  const [n, retry] = useState(0)
  const requireDue = Boolean(props.fromPlan && props.review)
  useEffect(() => {
    let ok = true
    void getEntry(props.id, props.mode !== 'static')
      .then((e) => {
        if (requireDue && !due(e.question)) throw Error('排期已变化，请返回学习计划核对。')
        if (ok) {
          set(e)
          warn('')
        }
      })
      .catch((e) => {
        if (ok) warn(getError(e))
      })
    return () => {
      ok = false
    }
  }, [props.id, props.mode, n, requireDue])
  if (error)
    return (
      <p role="alert">
        {error} <button onClick={() => retry(n + 1)}>重新读取</button>
      </p>
    )
  return entry ? (
    <Answer
      key={n}
      {...props}
      initial={entry}
      refresh={() => {
        set(undefined)
        retry(n + 1)
      }}
    />
  ) : (
    <p role="status">正在读取题目…</p>
  )
}

function Answer({
  initial,
  associate,
  complete,
  onPractice,
  autoChat,
  onChat,
  mode,
  id,
  reload,
  refresh,
  review,
  fromPlan,
  blind: practiceBlind,
  setBlind,
  embedded,
}: Props & { initial: Entry; refresh: () => void }) {
  const remote = !publicEdition && mode !== 'static'
  const key = 'jay.draft.' + (remote ? 'personal' : 'browser') + '.' + id
  const [entry, setEntry] = useState(initial)
  const { question: q, attempts } = entry
  const [draft, setDraft] = useState(() => read(key, q.answer, true))
  const [promote, prefer] = useState(false)
  const [reviewing, setReviewing] = useState(review)
  const blind = reviewing || practiceBlind
  const reviewKey = variantFor(q) ? '.review.' + variantFor(q) : '.review'
  const attemptKey = reviewing ? reviewKey : '.attempt'
  // A new attempt always starts blank. Restore an unfinished answer only on request.
  const [reviewText, writeReview] = useState('')
  const [resumeText, setResumeText] = useState(() => read(key + attemptKey, '', true))
  const [helped, used] = useState(false)
  const answerKey = 'jay.answer.v1.' + id
  const [separate, setSeparate] = useState(() => remote
    ? readRecord<{ answer: string; baseRevision: string } | null>(answerKey, null) : null)
  const { custom, preferred, effective } = relation(q)
  const seed = definition(q)
  const content = seed?.contentId
  const planDay = q.subjectId === 'frontend-ai' && planKey(q.day)
  const stream = content === 'day1-history' && effective?.tasks.includes('stream')
  const rag = content === ragId && effective?.tasks.includes('rag-diagnosis')
  const [savedProof] = useState(() => content === 'day1-history' ? readRecord<StreamDraft | null>(streamKey, null)?.proof : undefined)
  const [savedResult] = useState(() => content === ragId ? readRecord<{ragResult?: Result} | null>(taskKey, null)?.ragResult : undefined)
  const proof = stream ? savedProof : undefined
  const result = rag ? savedResult : undefined
  const variant = reviewing ? variantFor(q) : ''
  const prompt = variant || q.title
  const [reveal, show] = useState(false)
  const [panel, display] = useState<Mode | 'interview' | 'reference' | ''>('')
  const [follow, setFollow] = useState(() => read(key + '.follow', '', true))
  const [note, setNote] = useState(() => read(key + '.note', q.note ?? '', true))
  const [evidence, setEvidence] = useState(() => read(key + '.evidence', q.evidence ?? '', true))
  const [stage, setStage] = useState(() => read(key + '.stage', q.stage ?? '未自评', true))
  const [checks, mark] = useState<string[]>(() => read(key + '.checks', q.checks ?? criteria.map(() => '未测'), true))
  const [newVariant, writeVariant] = useState(() => read(key + '.variant', q.variant ?? '', true))
  const score = checks.filter((value) => value === '通过').length
  const tested = checks.filter((value) => value !== '未测').length
  const [title, setTitle] = useState(() => read(key + '.title', q.title, true))
  const [editing, edit] = useState(false)
  const [schedule, select] = useState('regular')
  const [busy, wait] = useState(false)
  const [status, notify] = useState('')
  const [error, warn] = useState('')
  const [stored, store] = useState(true)
  useEffect(() => {
    if (!busy) return
    const protect = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', protect)
    return () => window.removeEventListener('beforeunload', protect)
  }, [busy])
  const dirty = draft !== q.answer
  const unit = effective?.lesson
  const feedback = panel === 'explain' || panel === 'check' || panel === 'hint' ? q.assistant[panel] : undefined
  const currentAnswer = blind ? reviewText : draft
  const linking = resolveUnit(associate)
  const links = effective && !embedded && <>
    <a href={effective.path}>回到课节 · {effective.lesson.title}</a>
    <LessonReading path={effective.lesson.path} question={content} />
    {!rag && !stream && effective.tasks.map(task => <a key={task} href={projectPathFor(task)}>
      {effective.action ?? (effective.tasks.length === 1 ? '回到实作' : '实作 · ' + task)}
    </a>)}
  </>
  const hint = variant
    ? '先明确变式里改变了哪个条件，再说它如何影响原来的判断。'
    : q.hint || '先说清结论成立的条件。去掉其中一个条件，还能得到相同的结果吗？'
  const recordId = remote && (proof || result) ? evidenceId(result ? taskKey : streamKey) : undefined
  const experiment = remote && personalRecords() && !recordId ? undefined : result ? describe(result) : proof ? '实验 v' + proof.version + ' · ' + proofSummary(proof) : undefined
  const priorCheck = q.assistant.check && q.lastReview && (q.assistant.check.createdAt ?? 0) <= q.lastReview
  const stale = q.assistant.check && (priorCheck || !matchesCheck(q, q.assistant.check, currentAnswer, prompt))
  const previous = q.assistant.explain
  // Keep the original draft keys readable by older clients and the 1A export page.
  const fields = ['', '.title', '.stage', '.checks', '.note', '.variant', '.evidence', '.attempt', reviewKey, '.follow']
  const [pending, setPending] = useState(() => remote ? fields.filter((name) =>
    read(key + name, null, true) !== null && read(key + '.base' + name, '', true) !== q.revision,
  ) : [])
  function safeDraft(name: string, value: string | string[] | boolean | null) {
    const ok = remember(key + name, value, true)
    if (ok && remote && !pending.includes(name)) {
      if (!remember(key + '.base' + name, value === null ? null : q.revision, true)) store(false)
    }
    if (!ok) store(false)
  }
  function confirmBase() {
    for (const name of pending) {
      if (!remember(key + '.base' + name, q.revision, true)) store(false)
    }
    setPending([])
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return
    if (pending.length) {
      notify('请先核对来自其他版本的草稿。')
      return
    }
    wait(true)
    warn('')
    notify('')
    try {
      await fn()
    } catch (e) {
      warn(getError(e))
    } finally {
      wait(false)
    }
  }
  async function target(data: Target) {
    if (pending.length) throw Error('请先核对来自其他版本的草稿。')
    if (busy) throw Error('请等待上一项保存完成。')
    wait(true)
    try {
      const next = await commit(q, { action: 'target', ...data }, remote)
      setEntry(next)
      writeVariant(data.prompt)
      safeDraft('.variant', null)
      reload()
      notify('已安排 ' + moment(next.question.reviewAt!) + ' 复练')
    } finally {
      wait(false)
    }
  }
  function compare() {
    if (reviewing) {
      show(true)
      display('')
      return
    }
    void run(async () => {
      const next = await commit(q, { action: 'record', answer: reviewText, prompt, helped, proof: experiment, recordId }, remote)
      setEntry(next)
      safeDraft(attemptKey, null)
      safeDraft(attemptKey + '.help', null)
      reload()
      complete()
      show(true)
      display('')
    })
  }
  function save(c: Action) {
    void run(async () => {
      const data = await commit(q, c, remote)
      setEntry(data)
      reload()
      if (c.action === 'link') notify('已更新关联课节')
      if (c.action === 'save') {
        onPractice()
        setDraft(data.question.answer)
        safeDraft('', null)
        if (blind) safeDraft(attemptKey, null)
        notify(c.schedule ? '答案已保存，已加入复习' : '答案已保存')
      }
      if (c.action === 'schedule') notify('已加入复习，常用答案未变')
      if (c.action === 'review') {
        if (c.promote) {
          setDraft(data.question.answer)
          safeDraft('', null)
        }
        safeDraft(attemptKey, null)
        safeDraft(attemptKey + '.help', null)
        const last = data.attempts[0]
        const next = data.question
        switchMode(false)
        complete()
        const nextTime = next.reviewAt
          ? '下次复习在 ' +
            moment(next.reviewAt) +
            ' · ' +
            (variantFor(next) ? '变式「' + variantFor(next) + '」' : '原题「' + next.title + '」')
          : '已完成计划'
        notify(
          (last.kind === 'early' ? '提前试练已记录，原排期不变' : '本次复习已记录') +
            ' · 自评' +
            (c.needsPractice ? '还需再练' : '已经讲清') +
            ' · ' +
            labelHelp(c.helped) +
            '。' +
            nextTime +
            (next.weak ? '。仍需独立复测。' : ''),
        )
      }
      if (c.action === 'rename') {
        safeDraft('.title', null)
        edit(false)
      }
      if (c.action === 'note') {
        safeDraft('.stage', null)
        safeDraft('.checks', null)
        safeDraft('.variant', null)
        safeDraft('.note', null)
        safeDraft('.evidence', null)
        notify('学习记录已保存')
      }
    })
  }
  function assist(action: Mode, more = false) {
    onChat(false)
    display(action)
    if (publicEdition || !remote) return
    if (!more && q.assistant[action] && (action !== 'check' || !stale)) return
    void run(async () => {
      const result = await request<{ assistant: Assistant; feedbackRevision?: string }>(
        '/api/questions/' + id + (more ? '/follow-up' : '/assist'),
        'POST',
        {
          mode: action,
          prompt,
          variant: Boolean(variant),
          helped,
          draft: currentAnswer,
          revision: q.revision,
          feedbackRevision: q.feedbackRevision,
          ...(more ? { message: follow, expectedTurns: previous?.turns?.length ?? 0 } : {}),
        },
      )
      setEntry({ ...entry, question: { ...q, assistant: result.assistant, feedbackRevision: result.feedbackRevision } })
      if (more) {
        setFollow('')
        safeDraft('.follow', null)
      }
      reload()
    })
  }
  function switchMode(next: boolean, asReview = false) {
    setReviewing(asReview)
    onChat(false)
    used(false)
    prefer(false)
    setBlind(next)
    writeReview('')
    setResumeText(read(key + (asReview ? reviewKey : '.attempt'), '', true))
    show(false)
    display('')
    notify('')
  }
  const chatOpen = panel === 'interview' || autoChat
  const openChat = () => {
    display('interview')
    onChat(true)
  }
  const chatBox = !publicEdition && remote && chatOpen && (
    <InterviewChat
      questionId={id}
      answer={currentAnswer}
      open={chatOpen}
      disabled={busy}
      lab={effective?.tasks.length === 1 ? projectPathFor(effective.tasks[0]) : undefined}
      hint={hint}
      source={q.source}
      live={mode === 'live'}
      prompt={prompt}
      variant={Boolean(variant)}
      helped={helped}
      proof={experiment}
      recordId={recordId}
      mark={target}
      active={(v) => {
        remember('jay.interview.active.' + id, v)
        onPractice()
      }}
      close={() => {
        display('')
        onChat(false)
      }}
    />
  )
  const modelNotice =
    mode === 'live'
      ? '使用 AI 功能时，题目、当前回答和相关对话会发送至配置的模型。'
      : '离线模拟 · 不发送给模型，不作真实判分。'
  const plan = q.reviewAt ? (
    <button className="inline-link" disabled={busy} onClick={() => switchMode(true, true)}>
      <CalendarClock size={16} />
      {day(q.reviewAt)} · 复习
    </button>
  ) : (
    <div className="p-actions">
      <select aria-label="复习计划" value={schedule} onChange={(e) => select(e.target.value)}>
        <option value="regular">常规复习</option>
        <option value="sprint">冲刺 · 第 1、3、7 天</option>
      </select>
      <button className="outline" disabled={busy} onClick={() => save({ action: 'schedule', schedule })}>
        加入复习
      </button>
      {!blind && dirty && draft.trim() && (
        <button className="quiet" disabled={busy} onClick={() => save({ action: 'save', answer: draft, schedule })}>
          保存此稿并加入复习
        </button>
      )}
      <small>单独加入复习会保留原答案。</small>
    </div>
  )
  return (
    <article className="answer-card">
      {pending.length > 0 && (
        <section className="p-feedback" role="status">
          <p>草稿来自旧版本或来源不明。请对照当前记录，确认后仍需手动保存。</p>
          <details>
            <summary>查看当前记录</summary>
            <p>{q.title} · {q.stage}</p>
            <p>{q.answer || '暂无已保存答案'}</p>
            <p>{q.note} {q.evidence} {q.variant} {q.checks?.join(' · ')}</p>
          </details>
          <button className="outline" onClick={confirmBase}>已核对，继续编辑草稿</button>
        </section>
      )}
      <div className="between">
        <div className="p-meta">
          <span>{q.day}</span>
          {!embedded && (fromPlan || planDay) && <a className="inline-link" href={boardPath(fromPlan || planDay || 'all')}>
            {fromPlan ? '返回计划与排期' : '查看计划与排期'}
          </a>}
          {q.topic} {q.version && <small>v{q.version}</small>}
        </div>
        <div className="p-actions">
          {remote && (
            <button disabled={busy} title="修改题目" aria-label="修改题目" onClick={() => edit(!editing)}>
              <Pencil size={16} />
            </button>
          )}
          <button
            aria-pressed={!!q.favorite}
            aria-label="收藏此题"
            disabled={busy}
            onClick={() => save({ action: 'star', favorite: !q.favorite })}
          >
            <Star size={18} fill={q.favorite ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>
      {linking && (
        <div className="p-feedback">
          {unit?.uid === linking.uid ? (
            <a className="inline-link" href={linking.path}>
              已关联 · 返回{linking.title}
            </a>
          ) : (
            <button className="outline" disabled={busy} onClick={() => save({ action: 'link', unit: unitValue(linking) })}>
              把这道题关联到「{linking.title}」
            </button>
          )}
        </div>
      )}
      {editing ? (
        <form
          className="p-actions"
          onSubmit={(e) => {
            e.preventDefault()
            save({ action: 'rename', title })
          }}
        >
          <input
            aria-label="修改题目标题"
            required
            maxLength={250}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value)
              safeDraft('.title', e.target.value)
            }}
          />
          <button className="outline" disabled={busy}>
            保存题目
          </button>
          <button
            type="button"
            onClick={() => {
              safeDraft('.title', null)
              setTitle(q.title)
              edit(false)
            }}
          >
            取消
          </button>
        </form>
      ) : (
        <h2>{prompt}</h2>
      )}
      {reviewing && (
        <p className="mint">
          {q.reviewAt && q.reviewAt > Date.now() ? '提前试练 · 不占用到期任务' : '到期复习'} ·{' '}
          {variant ? '变式' : '复练原题'}
        </p>
      )}
      {!embedded && (!blind || reveal) && <p className="p-meta">
        {q.reviewAt == null ? '当前无排期' : '实际复习时间 · ' + moment(q.reviewAt)}
        {q.schedule === 'sprint' && <span>冲刺 · 加入后第 1、3、7 天</span>}
        {q.schedule === 'regular' && <span>常规复习</span>}
        {q.started != null && <span>加入于 {moment(q.started)}</span>}
      </p>}
      {!embedded && (!blind || reveal) && content && (q.version === undefined || q.version === seed?.version) && effective && effective === preferred &&
        <AnswerScope id={content} path={effective.lesson.path} />}
      {!blind && (
        <>
          <p className="p-detail">{q.detail}</p>
          <div className="p-links">
            {links}
            {q.source && /^https?:\/\//i.test(q.source) && (
              <a href={q.source} target="_blank" rel="noreferrer">
                原始资料
                <ArrowUpRight size={14} />
              </a>
            )}
          </div>
        </>
      )}
      <div className="between p-path">
        {reviewing ? (
          <button className="quiet" disabled={busy} onClick={() => switchMode(false)}>
            退出本次复习
          </button>
        ) : (
          <div role="group" aria-label="回答方式" className="p-modes">
            <button disabled={busy} aria-pressed={blind} onClick={() => !blind && switchMode(true)}>
              闭卷练习
            </button>
            <button disabled={busy} aria-pressed={!blind} onClick={() => blind && switchMode(false)}>
              整理答案
            </button>
          </div>
        )}
        {blind && reveal && links && <div className="p-links">{links}</div>}
        {rag && !embedded && (!blind || reveal) && <div className="p-links">
          <a href={effective?.path}>回到课程排障</a>
          <a href={projectPathFor(learningLinks.diagnosis.task)}>回到排障实作</a>
        </div>}
        {stream && !embedded && (!blind || reveal) && (
          <a className="inline-link" href={projectPathFor(learningLinks.stream.task)}>
            回到第 3 节实作 <ArrowUpRight size={14} />
          </a>
        )}
      </div>
      {status && (
        <p className="mint" role="status">
          {status}
        </p>
      )}
      {blind && autoChat && !reveal && chatBox}
      {blind ? (
        <>
          {!reveal && (
            <div className="between recall-lead">
              <small>{helped ? '本次已看过提示或对照' : '可先口述，再写要点'}</small>
              <Timer />
            </div>
          )}
          <label>
            本次闭卷回答
            <textarea
              rows={5}
              value={reviewText}
              maxLength={16000}
              placeholder="先用自己的话讲清原因和依据。"
              disabled={busy}
              readOnly={reveal}
              onChange={(e) => {
                if (!reviewText) onPractice()
                setResumeText('')
                safeDraft(attemptKey + '.help', helped)
                writeReview(e.target.value)
                safeDraft(attemptKey, e.target.value || null)
                notify('')
              }}
            />
          </label>
          {!reveal ? (
            <>
              <div className="p-actions">
                <button className="primary" disabled={busy || !reviewText.trim()} onClick={compare}>
                  对照答案
                </button>
                {
                  <button
                    className="quiet"
                    aria-pressed={panel === 'hint'}
                    onClick={() => {
                      used(true)
                      safeDraft(attemptKey + '.help', true)
                      display(panel === 'hint' ? '' : 'hint')
                    }}
                  >
                    <Lightbulb size={16} />
                    需要提示
                  </button>
                }
              </div>
              {resumeText && (
                <button
                  className="inline-link"
                  disabled={busy}
                  onClick={() => {
                    used(read(key + attemptKey + '.help', false, true))
                    writeReview(resumeText)
                    setResumeText('')
                  }}
                >
                  继续上次作答
                </button>
              )}
              {panel === 'hint' && <p className="p-feedback">{hint}</p>}
              {remote && !chatOpen && read('jay.interview.active.' + id, false) && (
                <button className="inline-link" onClick={openChat}>
                  继续上次面试
                </button>
              )}
              <p className="p-muted">
                {proof || result ? '作答后可对照实验记录。' : ''}
                {reviewing ? '自评后记录本次复习。' : '对照时记录本次作答，常用答案不变。'}
              </p>
            </>
          ) : (
            <>
              <div className="p-actions">
                <button
                  className="outline"
                  disabled={busy}
                  onClick={() => {
                    used(true)
                    safeDraft(attemptKey + '.help', true)
                    onChat(false)
                    show(false)
                    display('')
                    notify('')
                  }}
                >
                  继续修改
                </button>
                {!reviewing && reviewText !== q.answer && (
                  <button
                    className="primary"
                    disabled={busy || dirty}
                    onClick={() => save({ action: 'save', answer: reviewText })}
                  >
                    保存为常用答案
                  </button>
                )}
                <button
                  className="quiet"
                  disabled={busy}
                  onClick={() => {
                    if (reviewText !== q.answer && !confirm('清空这次作答并重试？已保存的答案不会变。')) return
                    show(false)
                    display('')
                    writeReview('')
                    used(false)
                    onChat(false)
                    safeDraft(attemptKey + '.help', null)
                    safeDraft(attemptKey, null)
                    notify('')
                  }}
                >
                  重新作答
                </button>
              </div>
              <div className="recall-result">
                <strong>
                  {labelHelp(helped)} · {variant ? '变式' : '原题'}
                </strong>
                {variant && <p>原题 · {q.title}</p>}
                {q.target && (
                  <div className="p-feedback">
                    <b>{q.target.resolved ? '上次已独立复练' : '上次待核对'}</b>
                    <p>{q.target.issue}</p>
                    <p>依据 · {q.target.basis || '未验证'}</p>
                  </div>
                )}
                {q.note && <p>上次复盘 · {q.note}</p>}
                {q.evidence && <p>核对依据 · {q.evidence}</p>}
                {q.source && /^https?:\/\//i.test(q.source) && (
                  <a className="inline-link" href={q.source} target="_blank" rel="noreferrer">
                    核对原始资料 <ArrowUpRight size={14} />
                  </a>
                )}
                {stale && q.assistant.check && (
                  <details className="p-notes">
                    <summary>上次检查对应旧回答</summary>
                    <FeedbackDetail check={q.assistant.check} />
                  </details>
                )}
              </div>
              {dirty && !reviewing && (
                <p className="amber">「整理答案」里还有未保存的草稿，请先处理草稿再替换常用答案。</p>
              )}
              {proof && (
                <section className="p-feedback p-proof">
                  <b>本次实验记录</b>
                  <p>{proofSummary(proof)}</p>
                  <p>
                    {passed(proof)
                      ? '「松林」出现在界面里，为什么追问时仍然回答「青梧」？试着说清这次请求带上了哪些消息。'
                      : '回看实作中未通过的请求，找一找哪里和预期不同。'}
                  </p>
                </section>
              )}
              {result && <div className="p-feedback"><b>本次实验记录</b><p>{describe(result)}</p></div>}
              {rag && variant && <div className="p-feedback">
                <b>变式核对</b><p>{variant===practiceVariant ? variantGuide : '先指出条件发生了什么变化，再核实原题的依据是否还成立。'}</p>
              </div>}
              {q.reference && (
                <div className="p-feedback">
                  <b>{rag && variant ? '原题参考，仅作比较' : '参考要点'}</b>
                  <p>{q.reference}</p>
                  {rag && <p>自查时逐项核对。第一处偏差在哪里？哪两条记录能证明？哪种改动无效？用什么结果推翻你的判断？</p>}
                </div>
              )}
              {q.answer && q.answer !== reviewText && (
                <div className="p-feedback">
                  <b>上次保存的答案</b>
                  <p>{q.answer}</p>
                </div>
              )}
              {remote && (
                <div className="p-coach">
                  <div className="p-actions">
                    <button
                      className="outline"
                      aria-pressed={panel === 'check'}
                      disabled={busy}
                      onClick={() => assist('check')}
                    >
                      检查本次回答
                    </button>
                    <button className="outline" aria-pressed={panel === 'interview'} disabled={busy} onClick={openChat}>
                      <MessagesSquare size={16} />
                      面试官追问
                    </button>
                  </div>
                  <small>{modelNotice}</small>
                  {panel === 'check' && !stale && feedback && (
                    <div className="p-feedback">
                      {feedback.verdict && <b>{verdicts[feedback.verdict]}</b>}
                      <MarkdownContent>{feedback.text}</MarkdownContent>
                    </div>
                  )}
                  {chatBox}
                </div>
              )}
              {!reviewing && (
                <details className="p-notes">
                  <summary>标出薄弱点，安排复练</summary>
                  <FocusForm
                    quote={reviewText}
                    save={target}
                    disabled={busy}
                    initial={{ issue: reviewText.slice(0, 1500), basis: experiment || '', prompt: q.variant || (rag ? practiceVariant : '') }}
                  />
                </details>
              )}
              {reviewing && (
                <>
                  <label className="promote-answer">
                    <input
                      type="checkbox"
                      disabled={dirty || busy}
                      checked={promote}
                      onChange={(e) => prefer(e.target.checked)}
                    />
                    把本次回答设为常用稿，保留原稿
                  </label>
                  {dirty && <small>整理区有未保存草稿，暂不替换。</small>}
                  <div className="p-actions p-rate">
                    {[false, true].map((f) => (
                      <button
                        key={String(f)}
                        disabled={busy}
                        className={f ? 'outline' : 'primary'}
                        onClick={() =>
                          save({
                            action: 'review',
                            needsPractice: f,
                            answer: reviewText,
                            prompt,
                            helped,
                            promote,
                            proof: experiment, recordId,
                          })
                        }
                      >
                        {f ? '还需再练' : '已经讲清'}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
          {!reviewing && <div className="p-schedule">{plan}</div>}
        </>
      ) : (
        <>
          <label>
            我的答案
            <textarea
              rows={5}
              maxLength={16000}
              disabled={busy}
              placeholder="先用自己的话回答，想想依据是什么。"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value)
                safeDraft('', e.target.value === q.answer ? null : e.target.value)
                notify('')
              }}
            />
          </label>
          {dirty && q.answer && (
            <details className="p-notes">
              <summary>对照已保存的答案</summary>
              <p>{q.answer}</p>
            </details>
          )}
          <div className="between p-mainline">
            <div className="p-actions">
              <button
                className="primary"
                disabled={busy || !dirty || !draft.trim()}
                onClick={() => save({ action: 'save', answer: draft })}
              >
                <Check size={16} />
                保存答案
              </button>
              <small>{dirty ? (stored ? '草稿未提交' : '草稿仅在本页') : !status && q.answer ? '已保存' : ''}</small>
            </div>
            {plan}
          </div>
          {remote && canSaveRecords() && (
            <div className="p-notes">
              <button className="quiet" disabled={busy || !dirty || !!pending.length} onClick={() => {
                const item = { answer: draft, baseRevision: q.revision }
                writeRecord(answerKey, item)
                setSeparate(item)
              }}>另存到工作台草稿</button>
              {separate && <details>
                <summary>对照另存稿{separate.baseRevision !== q.revision ? ' · 来自旧版本' : ''}</summary>
                <p>{separate.answer}</p>
                <button className="quiet" disabled={busy || dirty || !!pending.length} onClick={() => {
                  setDraft(separate.answer)
                  safeDraft('', separate.answer)
                }}>载入编辑器，不提交</button>
              </details>}
              <History recordKey={answerKey} />
            </div>
          )}
          <div className="p-coach">
            <div className="p-actions">
              <button
                className="outline"
                aria-pressed={panel === 'hint'}
                disabled={busy}
                onClick={() => assist('hint')}
              >
                <Lightbulb size={16} />
                给我提示
              </button>
              {remote && (
                <button
                  className="outline"
                  aria-pressed={panel === 'check'}
                  disabled={busy || !draft.trim()}
                  onClick={() => assist('check')}
                >
                  检查答案
                </button>
              )}
              {remote && (
                <button
                  className="outline"
                  aria-pressed={panel === 'explain'}
                  disabled={busy}
                  onClick={() => assist('explain')}
                >
                  直接看解释
                </button>
              )}
              {remote && (
                <button className="outline" aria-pressed={panel === 'interview'} disabled={busy} onClick={openChat}>
                  <MessagesSquare size={16} />
                  面试官追问
                </button>
              )}
              {q.reference && (
                <button className="quiet" onClick={() => display('reference')}>
                  参考要点
                </button>
              )}
            </div>
            {remote && <small>{modelNotice}</small>}
            {priorCheck ? (
              <p className="amber">上次检查针对复习前的回答。最新自评见「历次回答」。</p>
            ) : (
              stale && <p className="amber">答案或题目已改动，上次检查仅对应旧版本。</p>
            )}
            {remote && q.reference && (
              <details className="p-notes">
                <summary>不调用模型，查看固定提示</summary>
                <p>{q.hint}</p>
              </details>
            )}
            {panel === 'reference' && <p className="p-feedback">{q.reference}</p>}
            {panel === 'hint' && !remote && <p className="p-feedback">{q.hint}</p>}
            {feedback && (
              <div className="p-feedback">
                {feedback.verdict && <b>{verdicts[feedback.verdict]}</b>}
                {feedback.source === 'mock' && <small> 离线示例</small>}
                <MarkdownContent>{feedback.text}</MarkdownContent>
                {feedback.turns?.map((t, i) => (
                  <div key={i}>
                    <b>我 · {t.question}</b>
                    <MarkdownContent>{t.text}</MarkdownContent>
                  </div>
                ))}
                {panel === 'explain' && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      assist('explain', true)
                    }}
                  >
                    <label>
                      继续追问
                      <textarea
                        rows={2}
                        disabled={busy}
                        maxLength={2000}
                        value={follow}
                        onChange={(e) => {
                          setFollow(e.target.value)
                          safeDraft('.follow', e.target.value)
                        }}
                      />
                    </label>
                    <button className="outline" disabled={busy || !follow.trim()}>
                      发送追问
                    </button>
                  </form>
                )}
              </div>
            )}
            {chatBox}
          </div>
          <RecordBook q={q} attempts={attempts} />
          <details className="p-notes">
            <summary>
              <Flag size={15} /> 我的学习记录
            </summary>
            <div className="p-actions">
              <select
                aria-label="关联课节"
                disabled={busy}
                value={custom ? (unit ? unitValue(unit) : q.unit ?? '') : '@inherit'}
                onChange={(e) => save({ action: 'link', unit: e.target.value === '@inherit' ? null : e.target.value })}
              >
                <option value="@inherit">跟随推荐 · {preferred?.lesson.title ?? '暂无推荐'}</option>
                <option value="">不关联课节</option>
                {custom && !unit && q.unit && <option value={q.unit} disabled>保留旧关联 · {q.unit}</option>}
                <UnitOptions />
              </select>
              <select
                aria-label="方向归属"
                value={q.area ?? ''}
                onChange={(e) => save({ action: 'area', area: e.target.value })}
                disabled={busy}
              >
                <option disabled value="">
                  未分类
                </option>
                {areas.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
              <select aria-label="掌握程度" value={stage} onChange={(e) => {
                setStage(e.target.value)
                safeDraft('.stage', e.target.value)
              }}>
                {['未自评', '待写', '能答', '待追问', '已脱稿'].map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </div>
            <label>
              复盘与薄弱点
              <textarea
                rows={3}
                maxLength={4000}
                value={note}
                disabled={busy}
                onChange={(e) => {
                  setNote(e.target.value)
                  safeDraft('.note', e.target.value)
                }}
              />
            </label>
            <label>
              项目证据或复测记录
              <input
                maxLength={2000}
                value={evidence}
                disabled={busy}
                onChange={(e) => {
                  setEvidence(e.target.value)
                  safeDraft('.evidence', e.target.value)
                }}
              />
            </label>
            <details className="self-check">
              <summary>
                专项验收 · 已测 {tested} / 5 项 · 通过 {score} 项
              </summary>
              {criteria.map((name, i) => (
                <label key={name}>
                  {name}
                  <select
                    aria-label={name}
                    value={checks[i]}
                    disabled={busy}
                    onChange={(e) => {
                      const next = checks.map((v, j) => (i === j ? e.target.value : v))
                      mark(next)
                      safeDraft('.checks', next)
                    }}
                  >
                    {['未测', '通过', '待补'].map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </label>
              ))}
              {tested === 5 && (
                <p className="mint">
                  本次 {score} 分 ·{' '}
                  {score === 5 ? '继续下一项' : score === 4 ? '明早补练' : score === 3 ? '先补实验' : '重学后再试'}
                </p>
              )}
              <label>
                下次变式（只写题干）
                <textarea
                  rows={3}
                  disabled={busy}
                  value={newVariant}
                  maxLength={2000}
                  placeholder="换一个条件，结论还成立吗？"
                  onChange={(e) => {
                    writeVariant(e.target.value)
                    safeDraft('.variant', e.target.value)
                  }}
                />
              </label>
            </details>
            <button
              className="outline"
              disabled={busy}
              onClick={() => save({ action: 'note', stage, note, evidence, checks, variant: newVariant })}
            >
              保存学习记录
            </button>
            {q.savedAnswers
              ?.slice()
              .reverse()
              .map((a) => (
                <p key={a.createdAt}>
                  {day(a.createdAt)} · 历史答案 · {a.answer}
                </p>
              ))}
            {q.versions?.map((a) => (
              <p key={a.definition.version}>
                v{a.definition.version} · {a.definition.title} · {a.answer} {a.assistant.check?.text}
              </p>
            ))}
          </details>
        </>
      )}

      {busy && <p role="status">正在处理…</p>}
      {error && (
        <p role="alert">
          {error}{' '}
          <button
            onClick={() => {
              refresh()
              reload()
            }}
          >
            刷新记录
          </button>
        </p>
      )}
      {!stored && <p role="alert">当前浏览器无法保留草稿，请在离开前复制。</p>}
    </article>
  )
}
