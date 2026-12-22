import { foundationQuestions } from '../foundation'
import { retrievalQuestions, labPath } from '../retrievalPaths'
import { describe, diagnosis, practiceVariant, projectLink, ragId, taskKey, variantGuide, type Result } from '../rag'
import { useEffect, useState } from 'react'
import { ArrowUpRight, CalendarClock, Check, Flag, Lightbulb, MessagesSquare, Pencil, Star } from 'lucide-react'
import { passed, proofSummary, streamKey, type StreamDraft } from '../studio/streamTrial'
import { allUnits, href, projectFor } from '../course'
import { getError, read, remember, request } from './api'
import {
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
  review: boolean
  embedded: boolean
}
export function Editor(props: Props) {
  const [entry, set] = useState<Entry>()
  const [error, warn] = useState('')
  const [n, retry] = useState(0)
  useEffect(() => {
    let ok = true
    void getEntry(props.id, props.mode !== 'static')
      .then((e) => {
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
  }, [props.id, props.mode, n])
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
  blind: practiceBlind,
  setBlind,
  embedded,
}: Props & { initial: Entry; refresh: () => void }) {
  const remote = mode !== 'static'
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
  const [proof] = useState(() => (id === 'day1-history' ? read<StreamDraft | null>(streamKey, null)?.proof : undefined))
  const rag = id === ragId
  const foundation = Object.hasOwn(foundationQuestions,id) ? foundationQuestions[id as keyof typeof foundationQuestions] : undefined
  const retrieval = foundation ?? (Object.hasOwn(retrievalQuestions,id) ? retrievalQuestions[id as keyof typeof retrievalQuestions] : undefined)
  const [result] = useState(() => rag ? read<{ragResult?: Result} | null>(taskKey, null)?.ragResult : undefined)
  const variant = reviewing ? variantFor(q) : ''
  const prompt = variant || q.title
  const [reveal, show] = useState(false)
  const [panel, display] = useState<Mode | 'interview' | 'reference' | ''>('')
  const [follow, setFollow] = useState(() => read(key + '.follow', '', true))
  const [note, setNote] = useState(() => read(key + '.note', q.note ?? '', true))
  const [evidence, setEvidence] = useState(() => read(key + '.evidence', q.evidence ?? '', true))
  const [stage, setStage] = useState(q.stage ?? '未自评')
  const [checks, mark] = useState<string[]>(() => read(key + '.checks', q.checks ?? criteria.map(() => '未测'), true))
  const [newVariant, writeVariant] = useState(() => read(key + '.variant', q.variant ?? '', true))
  const score = checks.filter((value) => value === '通过').length
  const tested = checks.filter((value) => value !== '未测').length
  const [title, setTitle] = useState(q.title)
  const [editing, edit] = useState(false)
  const [schedule, select] = useState('regular')
  const [busy, wait] = useState(false)
  const [status, notify] = useState('')
  const [error, warn] = useState('')
  const [stored, store] = useState(true)
  const dirty = draft !== q.answer
  const unit = allUnits.find((u) => u.id === q.unit)
  const feedback = panel === 'explain' || panel === 'check' || panel === 'hint' ? q.assistant[panel] : undefined
  const currentAnswer = blind ? reviewText : draft
  const lab = retrieval ? (foundation?.lab ?? labPath) : rag ? projectLink : unit && unit.id !== 'challenge' ? '/projects/?lesson=' + unit.id : undefined
  const linking = allUnits.find((u) => u.id === associate)
  const hint = variant
    ? '先明确变式里改变了哪个条件，再说它如何影响原来的判断。'
    : q.hint || '先说清结论成立的条件。去掉其中一个条件，还能得到相同的结果吗？'
  const experiment = result ? describe(result) : proof ? '实验 v' + proof.version + ' · ' + proofSummary(proof) : undefined
  const priorCheck = q.assistant.check && q.lastReview && (q.assistant.check.createdAt ?? 0) <= q.lastReview
  const stale = q.assistant.check && (priorCheck || !matchesCheck(q, q.assistant.check, currentAnswer, prompt))
  const previous = q.assistant.explain
  function safeDraft(name: string, value: string | boolean | null) {
    store(remember(key + name, value, true))
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return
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
      const next = await commit(q, { action: 'record', answer: reviewText, prompt, helped, proof: experiment }, remote)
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
      if (c.action === 'rename') edit(false)
      if (c.action === 'note') {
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
    if (!remote) return
    if (!more && q.assistant[action] && (action !== 'check' || !stale)) return
    void run(async () => {
      const result = await request<{ assistant: Assistant }>(
        '/api/questions/' + id + (more ? '/follow-up' : '/assist'),
        'POST',
        {
          mode: action,
          prompt,
          variant: Boolean(variant),
          helped,
          draft: currentAnswer,
          revision: q.revision,
          ...(more ? { message: follow, expectedTurns: previous?.turns?.length ?? 0 } : {}),
        },
      )
      setEntry({ ...entry, question: { ...q, assistant: result.assistant } })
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
  const chatBox = remote && chatOpen && (
    <InterviewChat
      questionId={id}
      answer={currentAnswer}
      open={chatOpen}
      disabled={busy}
      lab={lab}
      hint={hint}
      source={q.source}
      live={mode === 'live'}
      prompt={prompt}
      variant={Boolean(variant)}
      helped={helped}
      proof={experiment}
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
      <div className="between">
        <div className="p-meta">
          <span>{q.day}</span>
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
          {q.unit === linking.id ? (
            <a className="inline-link" href={href(linking.id)}>
              已关联 · 返回{linking.title}
            </a>
          ) : id.startsWith('day1-') ? (
            <p>请选择自己的题目，关联到「{linking.title}」。内置题保留原课节。</p>
          ) : (
            <button className="outline" disabled={busy} onClick={() => save({ action: 'link', unit: linking.id })}>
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
            onChange={(e) => setTitle(e.target.value)}
          />
          <button className="outline" disabled={busy}>
            保存题目
          </button>
          <button
            type="button"
            onClick={() => {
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
      {!blind && (
        <>
          <p className="p-detail">{q.detail}</p>
          <div className="p-links">
            {retrieval && !embedded && <><a href={retrieval.path}>回到课节 · {retrieval.title}</a><a href={foundation?.lab ?? labPath}>{foundation?.action ?? '动手写融合与回退'}</a></>}
            {unit && !embedded && (
              <a href={rag ? diagnosis : href(unit.id) + '#preview'}>
                回到课节 · {unit.title}
                <ArrowUpRight size={14} />
              </a>
            )}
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
        {retrieval && blind && reveal && !embedded && <div className="p-links">
          <a href={retrieval.path}>回到课节 · {retrieval.title}</a>
          <a href={foundation?.lab ?? labPath}>{foundation?.action ?? '动手写融合与回退'}</a>
        </div>}
        {rag && !embedded && <div className="p-links">
          <a href={diagnosis}>回到课程排障</a>
          <a href={projectLink}>回到排障实作</a>
        </div>}
        {id === 'day1-history' && !embedded && (
          <a className="inline-link" href="/projects/?lesson=stream">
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
                {lab && id !== 'day1-history' && (
                  <a className="inline-link" href={lab}>
                    回到实验复测
                  </a>
                )}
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
                            proof: experiment,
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
                disabled={busy || id.startsWith('day1-')}
                value={q.unit ?? ''}
                onChange={(e) => save({ action: 'link', unit: e.target.value })}
              >
                <option value="">不关联课节</option>
                {allUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    {projectFor(u.id).short} · {u.title}
                  </option>
                ))}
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
              <select aria-label="掌握程度" value={stage} onChange={(e) => setStage(e.target.value)}>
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
                      store(remember(key + '.checks', next, true))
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
