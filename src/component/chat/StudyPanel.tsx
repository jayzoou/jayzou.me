import { useContext, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { SourceReference } from '../../../shared/ai/contracts'
import type { Study } from '../../../shared/ai/study'
import { guidePresets } from '../../../shared/explore/guide'
import { categories } from '../../content/catalog'
import { featuredProjects } from '../../content/projects'
import { type Step, samePlan, stepsFor } from '../../lib/ai/learning'
import { type useReadingIndex } from '../../lib/ai/readingIndex'
import { nextStep, type StudyState } from '../../lib/ai/useStudy'
import { ExploreActive, ExploreEntry } from '../../lib/explore/entry'

type Index = ReturnType<typeof useReadingIndex>
type Props = {
  plan: Study
  study: StudyState
  index: Index
}

function destination(step: Step, index: Index, bookmark?: SourceReference) {
  const path = step.article.path + '/'
  const anchors = index?.anchors[path]
  const anchor = bookmark?.path === path && bookmark.version === index?.version && anchors?.includes(bookmark.anchor)
    ? bookmark.anchor : step.anchor
  return path + (anchor && anchors?.includes(anchor) ? '#' + anchor : '')
}

export function StudyCard({ plan, study, index, edit }: Props & { edit: () => void }) {
  const steps = stepsFor(plan)
  const current = samePlan(plan, study.progress?.plan)
  const next = current && nextStep(plan, study.progress)
  return <div className="study-card">
    <ol>{steps.map(step => <li key={step.article.path}>
      <Link to={destination(step, index, current ? study.progress?.bookmark : undefined)} state={current ? { study: true } : { fromChat: true }}>
        {step.article.title}</Link>
      <small>{study.progress?.done.includes(step.article.path) ? '已完成' : step.relation} · {step.reason || step.task}</small>
    </li>)}</ol>
    <button type="button" onClick={edit}>{current ? '查看学习进度' : '调整或开始路线'}</button>
    {next && <Link to={destination(next, index, study.progress?.bookmark)} state={{ study: true }}>继续学习 →</Link>}
  </div>
}

export default function StudyPanel({ plan: initial, study, index, close }: Props & { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const explore = useContext(ExploreEntry)
  const exploring = useContext(ExploreActive)
  const [plan, setPlan] = useState(initial)
  const [notice, setNotice] = useState('')
  const { progress, save, complete, volatile } = study
  const active = samePlan(plan, progress?.plan)
  const steps = stepsFor(plan)
  const bookmark = active ? progress?.bookmark : undefined
  const next = nextStep(plan, active ? progress : undefined)
  const completed = steps.filter(s => progress?.done.includes(s.article.path)).length
  const project = plan.target === '/posts/vue/ssr' || plan.target === '/posts/frontend/rendering'
    ? featuredProjects.find(p => p.id === 'vite-react-static') : undefined
  const ai = plan.target.startsWith('/posts/ai/')
  useEffect(() => {
    const el = dialog.current
    el?.showModal()
    return () => el?.close()
  }, [])
  function adjust(change: Partial<Study>, reason = '') {
    setPlan({ ...plan, ...change })
    setNotice(reason)
  }
  function start() {
    if (progress && !active && !window.confirm('将替换当前路线，已完成的文章会保留。继续吗？')) return
    save({ plan, done: progress?.done ?? [] })
    setNotice('已开始。打开路线中的文章后会记住阅读章节，完成进度由你确认。')
  }
  return <dialog ref={dialog} className="local-panel study-panel" aria-label="学习路线" onCancel={close}>
    <header><h2>学习路线</h2><button type="button" onClick={close}>关闭</button></header>
    <small>本站文章 · 本地规划，不调用模型</small>
    <label>想学什么
      <select value={plan.target} onChange={e => adjust({ target: e.target.value, omit: [] })}>
        {categories.map(group => <optgroup key={group.id} label={group.label}>
          {group.articles.filter(a => a.status === 'published').map(a => <option key={a.path} value={a.path}>{a.title}</option>)}
        </optgroup>)}
      </select>
    </label>
    <div className="study-controls">
      <label>当前基础<select value={plan.level} onChange={e => adjust({ level: e.target.value === 'beginner' ? 'beginner' : 'familiar' })}>
        <option value="beginner">刚入门</option><option value="familiar">有基础</option>
      </select></label>
      <label>可用时间<select value={plan.minutes} onChange={e => adjust({ minutes: Number(e.target.value) })}>
        {[...new Set([5, 10, 15, 20, 30, plan.minutes])].sort((a, b) => a - b).map(n => <option value={n} key={n}>{n} 分钟</option>)}
      </select></label>
      <label>学习方式<select value={plan.practice ? 'practice' : 'read'} onChange={e => adjust({ practice: e.target.value === 'practice' })}>
        <option value="read">先理解</option><option value="practice">先动手</option>
      </select></label>
    </div>
    <div className="study-summary">
      <strong>{active ? '已完成 ' + completed + ' / ' + steps.length : steps.length + ' 步 · 约 ' + Math.min(plan.minutes, steps.length * 5) + ' 分钟'}</strong>
      {active ? next ? <Link className="study-primary" to={destination(next, index, bookmark)} state={{ study: true }}>
        {bookmark ? '从上次章节继续' : '继续学习'} →</Link> : <span>本轮已完成</span>
        : <button type="button" className="study-primary" disabled={!steps.length} onClick={start}>{progress ? '采用新路线' : '开始路线'}</button>}
    </div>
    <small>{volatile ? '当前使用临时记忆，刷新后不保证保留。' : '开始后仅在本机保存路线、阅读章节与完成状态。每步约 5 分钟，选读重点。'}</small>
    {notice && <small role="status">{notice}</small>}
    {index === null && <small>章节索引暂不可用，先打开原文。</small>}
    {bookmark && index && (bookmark.version !== index.version || !index.anchors[bookmark.path]?.includes(bookmark.anchor)) &&
      <small>原文已更新，将从当前路线推荐的位置继续。</small>}
    <ol>{steps.map(step => {
      const path = step.article.path
      const done = progress?.done.includes(path)
      return <li key={path} data-current={active && next?.article.path === path || undefined}>
        <div className="study-row"><span>{step.relation}{done && ' · 已完成'}</span>
          {active ? <button type="button" onClick={() => complete(path)}>{done ? '撤销完成' : '完成本步'}</button>
            : <button type="button" aria-label={'移除' + step.article.title} disabled={plan.omit.length >= 10}
              onClick={() => adjust({ omit: [...plan.omit, path] }, '已排除这篇，按剩余时间重新推荐。')}>移除</button>}
        </div>
        <Link to={destination(step, index, bookmark)} state={active ? { study: true } : { fromChat: true }}>{step.article.title} →</Link>
        {step.reason && <small>{step.reason}</small>}
        <p>{step.task}</p>
      </li>
    })}</ol>
    {!!plan.omit.length && <button type="button" onClick={() => adjust({ omit: [] })}>恢复移除的文章</button>}
    <div className="study-feedback">
      <button type="button" onClick={() => adjust({ level: 'beginner', practice: false, minutes: Math.max(plan.minutes, 10), omit: [] }, '先补背景，再读重点。')}>太难了</button>
      <button type="button" onClick={() => adjust({ minutes: Math.min(plan.minutes, 5), omit: [] }, '只保留本次重点。')}>时间太长</button>
      <button type="button" onClick={() => { dialog.current?.querySelector('select')?.focus(); setNotice('请重新选择学习目标。') }}>内容不对</button>
    </div>
    {ai && <button type="button" onClick={event => {
      if (exploring && !window.confirm('切换会结束当前探索。继续吗？')) return
      close()
      explore(event.currentTarget, undefined, { kind: 'guide', goal: guidePresets[1] })
    }}>预览 AI 工程导览 →</button>}
    {project && <Link to={'/projects/#project-' + project.id}>对照本站静态构建作品 · {project.title} →</Link>}
    {progress && <div className="study-footer">
      {!active && <button type="button" onClick={() => { setPlan(progress.plan); setNotice('') }}>回到已保存路线</button>}
      <button type="button" onClick={() => {
        if (window.confirm('清除当前学习路线、章节位置和已完成记录？')) { save(); setNotice('学习进度已清除。') }
      }}>清除学习进度</button>
    </div>}
  </dialog>
}
