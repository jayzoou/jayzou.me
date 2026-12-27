import { publicEdition } from '../edition'
import { useEffect, useState } from 'react'
import { CalendarClock, ArrowRight } from 'lucide-react'
import { projectPathFor } from '../../../shared/ai/learningLinks'
import { CheckScope } from '../PracticeScope'
import { done, useTopics } from '../progress'
import { lessons } from '../course'
import { personal, request } from './api'
import { boardPath, dayKey, loadLibrary, planned, type Library } from './plan'
import { due, moment, weak, type Index } from './store'
import './plan.css'

function Source({ file, day }: { file: string; day: string }) {
  const [body, setBody] = useState('')
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    let live = true
    void request<{ document: string }>('/api/plans?file=' + encodeURIComponent(file))
      .then(data => { if (live) setBody(data.document) })
      .catch(() => { if (live) setBody('原文暂不可用，请在计划目录核对。') })
    return () => { live = false }
  }, [file, open])
  return <details onToggle={e => setOpen(e.currentTarget.open)}>
    <summary>只读查看 {day} 原文</summary>
    {open && <pre tabIndex={0}>{body || '正在读取原文…'}</pre>}
  </details>
}

export function PlanBoard({ index, view }: { index: Index; view: string }) {
  const [library, set] = useState<Library>()
  const [failed, fail] = useState(false)
  const [filter, choose] = useState('全部')
  const states = useTopics(true)
  useEffect(() => {
    let live = true
    void loadLibrary().then(data => { if (live) set(data) }).catch(() => { if (live) fail(true) })
    return () => { live = false }
  }, [])
  if (publicEdition && view.startsWith('S')) return <p role="alert">公开版不提供私人冲刺安排。<a className="inline-link" href={boardPath()}>查看公开练习</a></p>
  if (view === 'unknown') return <p role="alert">无法识别学习日，请<a href={boardPath()}>返回全部计划</a>。</p>
  const { sprints = [], files, notes = [] } = library ?? {}
  const sprint = sprints.find(s => s.id === view || s.days.includes(view))
  const days = sprint?.id === view ? sprint.days : [view]
  const handoff = !publicEdition && days.some(d => d === 'Day83' || d === 'Day84')
  const marked = lessons.filter(l => states[l.group]?.review.includes(l.id))
  const rows = index.questions.map(planned).filter(({ q, key, extra }) => !q.retired &&
    (view === 'all' || (q.subjectId === 'frontend-ai' &&
      (key === view || (key && days.includes(key)) || extra.some(day => days.includes(day))))))
    .sort((a, b) => (a.q.reviewAt ?? Infinity) - (b.q.reviewAt ?? Infinity))
  const available = new Set(index.questions.flatMap(q => {
    const item = planned(q)
    return [item.key, ...item.extra]
  }))
  const dueCount = rows.filter(({ q }) => due(q)).length
  const weakCount = rows.filter(({ q }) => weak(q)).length
  const checks = rows.filter(row => row.scope?.check).length
  const scheduled = rows.filter(({ q }) => q.reviewAt != null).length
  const filtered = rows.filter(({ q, scope }) => filter === '全部' || (filter === '已到期' && due(q)) ||
    (filter === '薄弱题' && weak(q)) || (filter === '专项验证' && scope?.check) || (filter === '已排期' && q.reviewAt != null) ||
    (filter === '无排期' && q.reviewAt == null))
  return <section className="practice plan-board">
    <div className="practice-head">
      <div><div className="kicker"><CalendarClock size={17} />学习计划</div>
        <h1>专项验证与复习</h1></div>
      <a className="inline-link" href="/practice/?review=1">{publicEdition ? '全部到期复习' : '全部科目到期复习'} <ArrowRight size={16} /></a>
    </div>
    <div className="board-overview">
      <div className="p-actions">
        <select aria-label="选择学习日" value={view} onChange={e => location.assign(boardPath(e.target.value))}>
          <option value="all">{publicEdition ? '全部练习日' : '全部学习日 · 所有科目'}</option>
          {sprints.length > 0 && <optgroup label="冲刺执行表">{sprints.map(s =>
            <option key={s.id} value={s.id}>{s.id} · {s.title}</option>)}</optgroup>}
          {view.startsWith('S') && !sprint && <option value={view}>{view} · 待核对</option>}
          <optgroup label="每日计划">{Array.from({ length: 84 }, (_, i) => dayKey(i + 1))
            .filter(day => !publicEdition || available.has(day) || day === view).map(day =>
            <option key={day}>{day}</option>)}</optgroup>
        </select>
        <a href="/practice/">回题库</a>
        <button className="quiet" onClick={() => location.reload()}>刷新排期</button>
      </div>
      {publicEdition && <small>Day 表示课程中的练习分组。这里只列出有公开题目的学习日，不会读取个人计划或给你自动排期。</small>}
      {personal() && !library && !failed && <small>正在核对本机计划…</small>}
      {failed && <p role="alert">计划读取失败，个人排期仍按题库显示。请刷新重试。</p>}
      {notes.map(note => <small className="amber" key={note}>{note}</small>)}
      {sprint && <>
        <div className="p-actions">
          <a href={boardPath(sprint.id)}>{sprint.id} · {sprint.date} · {sprint.title}</a>
          {sprint.days.map(d => <a key={d} href={boardPath(d)} aria-current={view === d ? 'page' : undefined}>{d}</a>)}
        </div>
        {sprint.review && <p>复习表参考日 · {sprint.review}</p>}
        {sprint.prompts && <details><summary>查看当日口述问题</summary><p>{sprint.prompts}</p></details>}
      </>}
      {!publicEdition && days.map(day => {
        const file = files?.get(day)
        return file && <Source key={file} day={day} file={file}/>
      })}
      <small>计划建议首次练习后第 1、3、7 天复练。站内冲刺从加入复习时起算，到期以题目实际排期为准。查看计划和专项不会自动排期或记为通过。</small>
      {days.includes('Day81') && <p>压力复测还要核对第一轮的个人弱项。<a href={boardPath()}>回全部计划筛选薄弱题</a>。</p>}
      {handoff && <p>收官时核对实际作品、口述和剩余提醒。<a href={boardPath()}>回全部计划核对排期</a>，保留原题和未到期任务。</p>}
      {view === 'all' && marked.length > 0 && <details>
        <summary>课节复习标记 · {marked.length} 节，单独保留</summary>
        <div className="p-actions">{marked.map(l => <a key={l.uid} href={l.path}>{l.title}</a>)}</div>
      </details>}
    </div>
    <div className="p-actions board-tabs">
      {Object.entries({ 全部: rows.length, 已到期: dueCount, 已排期: scheduled, 无排期: rows.length - scheduled, 专项验证: checks, 薄弱题: weakCount })
        .map(([label, n]) => <button className="quiet" key={label} aria-pressed={filter === label}
          onClick={() => choose(label)}>{label} {n}</button>)}
    </div>
    {!filtered.length && (!handoff || rows.length > 0) && (library || failed) && <p>当前范围没有匹配题目。{!publicEdition && '可核对计划原文，或'}<a href={boardPath()}>查看全部学习日</a>。</p>}
    <div className="board-list">{filtered.map(({ q, key, effective, scope, extra }) => {
      const lesson = effective?.lesson
      const state = lesson && states[lesson.group]
      const active = due(q)
      const browser = q.browserOnly || index.aiMode === 'static'
      const params = new URLSearchParams({ id: q.id, subject: q.subjectId, fromPlan: view, via: browser ? 'browser' : 'personal' })
      const linked = [key, ...extra].filter(d => !!d && d !== view)
      const reuse = extra.some(day => days.includes(day))
      return <article key={q.id} className="board-row">
        <small>{reuse && <span className="amber">跨日复测 · </span>}{q.day} {q.browserOnly && ' · 仅本浏览器'} {weak(q) && ' · 薄弱题'}
          {q.lastPractice != null && <span> · 上次练习 {moment(q.lastPractice)}</span>}</small>
        <h3>{q.title}</h3>
        <div className="p-actions">
          <strong className={active ? 'amber' : 'mint'}>{q.reviewAt == null ? '暂无排期' :
            (active ? '已到期 · ' : '下次 · ') + moment(q.reviewAt)}</strong>
          {q.lastReview != null && <small>上次复习 {moment(q.lastReview)}</small>}
        </div>
        <div className="p-actions">
          <a className="outline" href={'/practice/?' + params + (active ? '&review=1' : '')}>
            {active ? '开始到期复习' : '闭卷练习'}</a>
          <a href={'/practice/?' + params + '&mode=edit'}>{q.reviewAt == null ? '整理答案与排期' : '查看记录与排期'}</a>
        </div>
        {lesson && effective && <div className="p-actions">
          <a href={effective.path}>{lesson.title}</a>
          {state && done(state, lesson) && <small>{lesson.renderer === 'project' ? '自测已答对' : '已读完'}</small>}
          {state?.review.includes(lesson.id) && <small>已标记复习</small>}
          {effective.tasks.map(task => <a key={task} href={projectPathFor(task)}>
            {scope ? scope.role + ' · ' + scope.task : '实作 · ' + task}</a>)}
        </div>}
        {scope?.check && lesson && <CheckScope scope={scope} path={lesson.path}/>}
        {q.subjectId === 'frontend-ai' && linked.length > 0 && <div className="p-actions">
          {linked.map(day => <a key={day} href={boardPath(day)}>{key === day ? '原分组' : '延伸复测'} · {day}</a>)}
        </div>}
      </article>
    })}</div>
  </section>
}
