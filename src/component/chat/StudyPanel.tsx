import { chapterSets, studyKeyFor, studyPath } from '../../../shared/ai/chapters'
import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, Check, ChevronRight, Clock3, SlidersHorizontal, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import styles from './StudyCard.module.css'
import type { SourceReference } from '../../../shared/ai/contracts'
import { diagnosisTarget, type Study } from '../../../shared/ai/study'
import { guidePresets } from '../../../shared/explore/guide'
import { readingGroups } from '../../content/catalog'
import { sidePages } from '../../content/projects'
import { type Step, samePlan, stepsFor, published } from '../../lib/ai/learning'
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
  const path = studyPath(step.article.path) + '/'
  const anchors = index?.anchors[path]
  const anchor = bookmark && studyKeyFor(bookmark.path, bookmark.anchor) === step.article.path && bookmark.version === index?.version && anchors?.includes(bookmark.anchor)
    ? bookmark.anchor : step.anchor
  return path + (anchor && anchors?.includes(anchor) ? '#' + anchor : '')
}

type CardProps = Props & {
  messageId: string
  disabled: boolean
  edit: (plan: Study) => void
  apply: (plan: Study) => void
  practice: (plan: Study) => void
  confirmed: boolean
  onReference: (source: SourceReference & { title: string }) => void
}

function startPlan(plan: Study, study: StudyState) {
  if (study.progress && !window.confirm('将替换当前路线，已完成的文章会保留。继续吗？')) return false
  study.save({ plan, done: study.progress?.done ?? [] })
  return true
}

export function StudyCard({ plan, study, index, edit, messageId, disabled, apply, practice, confirmed, onReference }: CardProps) {
  const [minutes, setMinutes] = useState<number>()
  const adjusting = minutes !== undefined
  const shown = adjusting ? { ...plan, minutes } : plan
  const steps = stepsFor(shown)
  const current = samePlan(shown, study.progress?.plan)
  const next = nextStep(shown, study.progress)
  const bookmark = current ? study.progress?.bookmark : undefined
  const completed = steps.filter(step => study.progress?.done.includes(step.article.path)).length
  const first = next ?? steps[0]
  const title = published(shown.target)?.title
  const footer = useRef<HTMLElement>(null)
  const focusTarget = useRef<HTMLButtonElement>(null)
  const wasAdjusting = useRef(false)
  useEffect(() => {
    const row = footer.current
    if (!row || (!adjusting && !wasAdjusting.current)) return
    if (adjusting !== wasAdjusting.current) focusTarget.current?.focus({ preventScroll: true })
    wasAdjusting.current = adjusting
    row.scrollIntoView({ block: 'nearest' })
  }, [adjusting, minutes])
  if (plan.topic === 'diagnosis' && plan.target === diagnosisTarget) return <div className={styles.card}>
    <header>
      <h2>图书馆 · 找出第一处错误</h2>
      <div className={styles.meta}><Clock3 size={14} aria-hidden />预计 {plan.minutes} 分钟 · {plan.level === 'beginner' ? '从原句开始' : '先做预测'}</div>
    </header>
    <footer>
      <button type="button" className="chat-primary" disabled={disabled} onClick={() => practice(plan)}>
        {confirmed ? '已完成 · 再练一次' : '开始短练习'}<ArrowRight size={16} aria-hidden />
      </button>
      <button type="button" onClick={() => edit({ ...plan, topic: undefined })}>改看阅读路线</button>
    </footer>
  </div>
  return <div className={`study-card ${styles.card}`} onKeyDown={event => {
    if (adjusting && event.key === 'Escape') { event.preventDefault(); setMinutes(undefined) }
  }}>
    <header>
      <h2>{title}{shown.practice ? '练习' : shown.level === 'beginner' ? '入门' : '进阶'}</h2>
      <div className={styles.meta} aria-live="polite">
        <Clock3 size={14} aria-hidden />约 {Math.min(shown.minutes, steps.length * 5)} 分钟
        <span>·</span>{steps.length} 步<span>·</span>
        {current ? '已完成 ' + completed + ' 步' : shown.level === 'beginner' ? '适合初学者' : '已有基础'}
      </div>
    </header>
    <ol>{steps.map((step, i) => {
      const { path, title } = step.article
      const done = study.progress?.done.includes(path)
      const target = destination(step, index, bookmark)
      const anchor = target.split('#')[1]
      return <li key={path} data-current={next?.article.path === path || undefined}>
        <details data-reading={messageId + path}>
          <summary>
            <span className={styles.number}>{done ? <><Check size={15} aria-hidden /><span className="sr-only">已完成</span></> : i + 1}</span>
            <span><strong>{title}</strong><small>{step.reason || step.task}</small></span>
            <ChevronRight size={16} aria-hidden />
          </summary>
          <div className={styles.detail}>
            {step.reason && <p>{step.task}</p>}
            <Link to={target} state={current ? { study: true } : { fromChat: true }}>读原文 <ArrowUpRight size={14} aria-hidden /></Link>
            {anchor && <button type="button" disabled={disabled}
              onClick={() => onReference({ path: studyPath(path) + '/', anchor, version: index?.version, title })}>围绕本节提问</button>}
            {current && <button type="button" onClick={() => study.complete(path)}>{done ? '撤销完成' : '完成本步'}</button>}
          </div>
        </details>
      </li>
    })}</ol>
    <footer ref={footer}>
      {!adjusting && first && <Link className="chat-primary" to={destination(first, index, bookmark)} state={{ study: true }}
        onClick={event => {
          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
          if (!current && !startPlan(plan, study)) event.preventDefault()
        }}>
        {!next ? '回顾路线' : current ? '继续学习' : '开始学习'}<ArrowRight size={16} aria-hidden />
      </Link>}
      {adjusting ? <>
        <div role="group" aria-label="选读时长">
          {[...new Set([5, 10, 15, plan.minutes])].sort((a, b) => a - b).map(value =>
            <button type="button" key={value} ref={minutes === value ? focusTarget : undefined}
              aria-pressed={minutes === value} onClick={() => setMinutes(value)}>{value} 分钟</button>)}
        </div>
        <button type="button" className="chat-primary" disabled={disabled || !steps.length}
          onClick={() => { apply(shown); setMinutes(undefined) }}>应用调整</button>
        <button type="button" onClick={() => edit(shown)}>更多设置</button>
        <button type="button" aria-label="取消调整" onClick={() => setMinutes(undefined)}>取消</button>
      </> : <>
        <button type="button" ref={focusTarget} disabled={disabled} onClick={() => setMinutes(plan.minutes)}>
          <SlidersHorizontal size={16} aria-hidden />调整路线
        </button>
        {current && <button type="button" onClick={() => edit(plan)}>查看学习进度</button>}
        {plan.target === diagnosisTarget && <button type="button" disabled={disabled} onClick={() => practice(plan)}>
          {confirmed ? '再练一次' : '单独练习'} · 核对引用
        </button>}
      </>}
    </footer>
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
  const project = plan.target === '/posts/vue' || plan.target === '/posts/frontend/rendering'
    ? sidePages : undefined
  const ai = plan.target.startsWith('/posts/ai/')
  useLayoutEffect(() => {
    const el = dialog.current
    el?.showModal()
    return () => el?.close()
  }, [])
  function adjust(change: Partial<Study>, reason = '') {
    setPlan({ ...plan, ...change })
    setNotice(reason)
  }
  function start() {
    if (!startPlan(plan, study)) return
    setNotice('已开始。打开路线中的文章后会记住阅读章节，完成进度由你确认。')
  }
  return <dialog ref={dialog} className="study-panel" aria-label="学习路线" onCancel={close}
    onClick={event => {
      if (event.target !== event.currentTarget) return
      const box = event.currentTarget.getBoundingClientRect()
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) close()
    }}>
    <header><h2>学习路线</h2><button type="button" onClick={close} aria-label="关闭" title="关闭学习路线"><X size={20} aria-hidden /></button></header>
    <small>文章和交互作品 · 本地规划，不调用模型</small>
    <label>想学什么
      <select value={plan.target} onChange={e => adjust({ target: e.target.value, topic: undefined, omit: [] })}>
        {readingGroups.map(group => <optgroup key={group.id} label={group.section === 'work' ? '作品 · ' + group.label : group.label}>
          {group.articles.filter(a => a.status === 'published').flatMap(article => {
            const chapters = chapterSets.find(set => set.path === article.path)?.chapters ?? []
            return [
              ...chapters.map(ch => <option key={article.path + ch.slug} value={article.path + '/' + ch.slug}>{ch.title}</option>),
              <option key={article.path} value={article.path}>{article.title}</option>,
            ]
          })}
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
      explore(event.currentTarget, undefined, { kind: 'guide', goal: guidePresets['AI 工程'] })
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
