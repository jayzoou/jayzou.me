import { useState, useEffect } from 'react'
import { moment, labelHelp, verdicts, type Question, type Attempt, type Feedback } from './store'
import { MarkdownContent } from './MarkdownContent'

export function Timer() {
  const [until, set] = useState(0)
  const [seconds, show] = useState(0)
  useEffect(() => {
    if (!until) return
    const tick = () => show(Math.max(0, Math.ceil((until - Date.now()) / 1000)))
    tick()
    const id = setInterval(tick, 500)
    return () => clearInterval(id)
  }, [until])
  return until ? (
    <button type="button" className="inline-link" onClick={() => set(0)}>
      {seconds ? seconds + ' 秒 · 停止' : '时间到 · 重置'}
    </button>
  ) : (
    <select
      aria-label="作答计时"
      className="answer-clock"
      value=""
      onChange={(e) => set(Date.now() + Number(e.target.value) * 1000)}
    >
      <option value="" disabled>
        不计时
      </option>
      {[45, 60, 90].map((t) => (
        <option key={t} value={t}>
          {t} 秒
        </option>
      ))}
    </select>
  )
}
export function FeedbackDetail({ check }: { check: Feedback }) {
  return (
    <section className="check-detail">
      <small>
        {check.source === 'mock' ? '离线示例' : '检查记录'} · {check.createdAt ? moment(check.createdAt) : '早期记录'} ·
        题目 v{check.version ?? 1}
      </small>
      {check.prompt && <p>{check.prompt}</p>}
      <p>{check.checkedAnswer || '原记录没有保留对应回答'}</p>
      {check.verdict && <strong>{verdicts[check.verdict]}</strong>}
      <MarkdownContent>{check.text}</MarkdownContent>
    </section>
  )
}
export function RecordBook({ q, attempts }: { q: Question; attempts: Attempt[] }) {
  const checks = [...(q.assistant.checkHistory ?? []), ...(q.assistant.check ? [q.assistant.check] : [])].reverse()
  if (!attempts.length && !checks.length) return null
  return (
    <details className="p-notes record-book">
      <summary>
        历次回答 {attempts.length} · 检查记录 {checks.length}
      </summary>
      {attempts.map((a, i) => (
        <section key={i}>
          <small>
            {moment(a.createdAt)} · {a.kind === 'early' ? '提前试练' : a.kind === 'blind' ? '闭卷作答' : '到期复习'} ·{' '}
            {labelHelp(a.helped)}
            {a.version ? ' · 题目 v' + a.version : ''}
          </small>
          {a.prompt && (
            <p>
              {a.variant ? '变式' : '原题'} · {a.prompt}
            </p>
          )}
          <p>{a.answer}</p>
          {a.needsPractice !== undefined && <b>自评 · {a.needsPractice ? '还需再练' : '已经讲清'}</b>}
          {a.proof && <p>{a.proof}</p>}
        </section>
      ))}
      {checks.map((c, i) => (
        <FeedbackDetail key={i} check={c} />
      ))}
    </details>
  )
}
export type Target = { prompt: string; issue: string; basis: string }
export function FocusForm({
  initial,
  quote,
  save,
  disabled,
}: {
  initial: Target
  quote?: string
  save: (data: Target) => Promise<void>
  disabled: boolean
}) {
  const [data, set] = useState(initial)
  const sentences =
    quote
      ?.split(/(?<=[。！？!?])|\n/)
      .map((s) => s.trim())
      .filter(Boolean) ?? []
  const [done, finish] = useState(false)
  const [error, warn] = useState('')
  if (done)
    return (
      <p className="mint" role="status">
        已安排复练，先回答这道变式。核对时再显示原句和依据。
      </p>
    )
  return (
    <form
      className="focus-form"
      onSubmit={async (e) => {
        e.preventDefault()
        try {
          await save(data)
          finish(true)
        } catch (e) {
          warn(e instanceof Error ? e.message : '保存失败，请重试。')
        }
      }}
    >
      {sentences.length > 1 && (
        <label>
          选取原句
          <select value="" onChange={(e) => set({ ...data, issue: '「' + e.target.value.slice(0, 2800) + '」' })}>
            <option value="" disabled>
              选择要复查的那一句
            </option>
            {sentences.map((s, i) => (
              <option key={i} value={s}>
                {s.slice(0, 100)}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        哪句话还要核对，为什么？
        <textarea
          rows={3}
          required
          maxLength={4000}
          value={data.issue}
          onChange={(e) => set({ ...data, issue: e.target.value })}
        />
      </label>
      <label>
        核对依据或复测结果
        <textarea
          rows={2}
          maxLength={2000}
          placeholder="没有依据时留空，标记为未验证"
          value={data.basis}
          onChange={(e) => set({ ...data, basis: e.target.value })}
        />
      </label>
      <label>
        下次怎么问
        <textarea
          required
          rows={2}
          maxLength={2000}
          value={data.prompt}
          onChange={(e) => set({ ...data, prompt: e.target.value })}
        />
      </label>
      <button className="primary" disabled={disabled || !data.prompt.trim() || !data.issue.trim()}>
        明天复练这一问
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  )
}
