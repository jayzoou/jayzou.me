import ShareLink from './ShareLink'
import type { Shared } from '../../lib/explore/share'
import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { guidePresets as presets, guidePath, guideResponse, itinerary, lessonIds, lessons, limits, localRoute, type LessonId } from '../../../shared/explore/guide'
import { getSkillDestination, getSkillSelection } from '../../content/skills'
import { aiRequestOptions, apiUrl } from '../../lib/ai/client'
import { bookmark, readBookmark, createGuideTask, guideSpot, readRoutes, saveRoutes, type GuideTask } from '../../lib/explore/guideTask'
import { normalizeRoute, skillsPath } from '../../lib/pageRoutes'
import { describeChanges } from '../../../shared/explore/facts'
import type { Target } from '../../lib/explore/targets'
import { adapters } from './ExperimentView'
import ExploreOverlay from './ExploreOverlay'
import styles from './Explore.module.css'

function destination(id: LessonId) {
  const lesson = lessons[id]
  if ('feature' in lesson) return
  const topic = getSkillSelection(lesson.topic).topic
  const article = topic && getSkillDestination(topic)
  if (topic && article) return { ...article, topic, heading: lesson.heading, anchor: 'anchor' in lesson ? lesson.anchor : undefined }
}
function RouteEditor({ steps, change }: { steps: LessonId[]; change: (steps: LessonId[]) => void }) {
  return <>
    <div className={styles.row}><strong>探索路线</strong><small>约 {Math.ceil(steps.reduce((sum, id) => sum + lessons[id].seconds, 0) / 60)} 分钟</small></div>
    {steps.map((id, index) => <div key={id} className={styles.row}>
      <span>{index + 1} · {lessons[id].title}</span>
      <div>
        <button type="button" aria-label={'上移' + lessons[id].title} disabled={!index} onClick={() => {
          const copy = [...steps]
          copy.splice(index, 1)
          copy.splice(index - 1, 0, id)
          change(copy)
        }}>↑</button>
        <button type="button" aria-label={'移除' + lessons[id].title} onClick={() => change(steps.filter(step => step !== id))}>×</button>
      </div>
    </div>)}
    {steps.length < limits.steps && <select aria-label="添加导览步骤" value="" onChange={event => {
      const id = lessonIds.safeParse(event.target.value)
      if (id.success) change([...steps, id.data])
    }}>
      <option value="" disabled>＋ 添加一步</option>
      {lessonIds.options.filter(id => !steps.includes(id)).map(id => <option key={id} value={id}>{lessons[id].title}</option>)}
    </select>}
  </>
}

function Journey({ task, mounted, folded, exit, save, inspect }: {
  inspect: () => void
  task: GuideTask; mounted: Target[]; folded: boolean; exit: () => void; save: (steps: LessonId[]) => void
}) {
  const state = useSyncExternalStore(task.subscribe, task.snapshot)
  const { index, receipts, status } = state
  const navigate = useNavigate()
  const location = useLocation()
  const id = task.steps[index]
  const lesson = lessons[id]
  const article = lesson && destination(id)
  const lab = lesson && task.lab(id)
  const target = lab && mounted.find(t => t.feature === lab.feature.id &&
    (lab.feature.id !== 'skill-connections' || t.label === '技能图谱画布'))
  const path = article?.path ?? (lab?.feature.id === 'skill-connections' ? skillsPath : undefined)
  const arrived = !path || normalizeRoute(location.pathname) === normalizeRoute(path)
  const active = status === 'running' && !folded
  const [notice, setNotice] = useState('')
  const [located, setLocated] = useState(false)
  const [navigating, setNavigating] = useState(false)
  const expected = useRef<string | undefined>(undefined)
  const previous = useRef(location.key)
  const card = useRef<HTMLDivElement>(null)
  const saved = useRef(false)
  const completed = receipts.filter(r => !r.skipped).map(r => r.id)
  useEffect(() => {
    bookmark(task.steps.slice(index))
  }, [task, index])
  useEffect(() => {
    if (folded) task.pause()
    if (!active) return
    const timer = setTimeout(task.pause, task.remaining() + 10)
    return () => clearTimeout(timer)
  }, [active, folded, task])
  useEffect(() => {
    if (previous.current === location.key) return
    previous.current = location.key
    if (expected.current !== normalizeRoute(location.pathname)) task.pause()
    expected.current = undefined
  }, [location, task])
  useEffect(() => {
    if (status !== 'complete' || saved.current) return
    saved.current = true
    const ids = receipts.filter(r => !r.skipped).map(r => r.id)
    if (ids.length) save(ids)
  }, [receipts, status, save])
  useEffect(() => {
    setLocated(false)
    if (!arrived || !active || !lesson) return
    const frame = requestAnimationFrame(() => {
      const element = target?.element ?? (article?.anchor ? document.getElementById(article.anchor) : article?.heading
        ? Array.from(document.querySelectorAll('main h2')).find(el => el.textContent?.includes(article.heading)) : undefined)
      if (element) {
        element.scrollIntoView({ block: article?.heading ? 'start' : 'center' })
        setLocated(true)
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [active, arrived, lesson, article?.anchor, article?.heading, target, location.key])
  useEffect(() => {
    card.current?.scrollTo(0, 0)
  }, [index, status])

  function visit(url: string) {
    if (expected.current || !task.reserve(id)) return
    expected.current = normalizeRoute(url.split('?')[0])
    setNavigating(true)
    void Promise.resolve(navigate(article?.anchor ? url + '#' + article.anchor : url)).catch(() => {
      expected.current = undefined
      setNotice('页面暂时无法打开，可以重试或跳过。')
    }).finally(() => {
      setNavigating(false)
    })
  }
  const finished = status === 'complete' || status === 'expired'
  const frame = lab?.instance.snapshot()
  const View = frame && adapters[frame.feature].view
  const done = receipts[index]
  const exhausted = state.actions >= limits.actions
  const remaining = task.steps.slice(done ? index + 1 : index)
  return <div className={styles.content} ref={card}>
    <div className={styles.row}>
      <strong>{finished ? '探索总结' : '第 ' + (index + 1) + ' / ' + task.steps.length + ' 站'}</strong>
      {!finished && <button type="button" onClick={status === 'paused' ? task.resume : task.pause}>{status === 'paused' ? '继续导览' : '暂停'}</button>}
      <button type="button" onClick={exit}>退出导览</button>
    </div>
    <progress value={receipts.length} max={task.steps.length} aria-label="导览进度" />
    {finished ? <>
      <h2>{status === 'expired' ? '已达到时间上限' : '本次完成 ' + completed.length + ' 站'}</h2>
      {receipts.map(r => <section key={r.id}>
        <h3>{lessons[r.id].title}</h3>
        <small>{r.detail}</small>
        {!r.skipped && <p>{lessons[r.id].takeaway}</p>}
      </section>)}
      <button type="button" className={styles.primary} onClick={exit}>返回探索</button>
    </> : <>
      <h2>{lesson.title}</h2>
      {status === 'paused' ? <p role="status">已暂停。继续后会重新定位这一站。</p> : <>
        <p>{lesson.prompt}</p>
        {active && arrived && target && createPortal(<ExploreOverlay target={target} number={index + 1} tracePointer={false} />, document.body)}
        {['stream', 'retrieval', 'guard'].includes(id) && <button type="button" className={styles.primary} onClick={inspect}>拆开一次助手回复 →</button>}
        {article && <div className={styles.readout}>
          <small>{article.label.startsWith(article.topic.label + ' · ') ? article.label : article.topic.label + ' · ' + article.label}</small>
          <div>{article.heading}</div>
          {arrived && <Link to={skillsPath + '?skill=' + article.topic.id}>在技能图谱中查看 →</Link>}
        </div>}
        {!arrived && path ? <button type="button" disabled={exhausted || navigating} className={styles.primary} onClick={() => visit(path)}>
          {article ? '前往文章章节' : '前往技能图谱'} →
        </button> : <>
          <small>{located ? '已定位 · ' + (target?.label ?? article?.heading)
            : article ? '可在文章目录中查找本节' : '当前使用独立实验'}</small>
          {lab && frame && View && <>
            <Suspense fallback={<p>正在打开实验…</p>}>
              <div className={styles.stage} inert>
                <View experiment={lab.instance} values={frame.values} compare={frame.compare} spot={guideSpot} setSpot={() => {}} />
              </div>
            </Suspense>
            <div className={styles.snapshot}>{done?.detail ?? describeChanges(lab.feature, frame.values, { ...frame.values, ...lab.patch }) + ' · 对比原版'}</div>
            {done ? <p role="status">{lesson.takeaway}</p> : <button type="button" className={styles.primary} disabled={exhausted} onClick={() => {
              if (!task.apply(id, frame.revision)) setNotice('实验状态已变化，未执行。可以跳过本站。')
            }}>确认演示</button>}
          </>}
          {(done || article) && <button type="button" className={styles.primary} onClick={() => task.advance(id)}>
            {index + 1 === task.steps.length ? '查看总结' : '下一站'} →
          </button>}
        </>}
        <div className={styles.row}>
          <small>{state.actions} / {limits.actions} 次导航与演示</small>
          {!done && <button type="button" disabled={navigating} onClick={() => { setNotice(''); task.advance(id, true) }}>跳过本站</button>}
        </div>
        {exhausted && <small>已达到操作上限，不能再导航或演示。</small>}
        {notice && <p role="status">{notice}</p>}
        <details className={styles.stops}>
          <summary>查看路线 · {task.steps.length} 站</summary>
          {task.steps.map((stop, i) => <div key={stop} aria-current={i === index ? 'step' : undefined}>
            {i + 1} · {lessons[stop].title} {receipts[i] ? receipts[i].skipped ? ' · 已跳过' : ' · 已完成' : ''}
          </div>)}
        </details>
      </>}
    </>}
    {frame && lab && !finished && <ShareLink label="分享本站实验" data={{
      kind: 'feature', feature: frame.feature, version: frame.version, values: frame.values, compare: frame.compare,
      spot: frame.feature === 'interactive-cat' ? guideSpot : undefined,
      steps: remaining.length ? remaining : undefined,
    }} />}
    <ShareLink label="分享路线" data={{ kind: 'guide', steps: task.steps, start: finished ? 0 : index }} />
  </div>
}

export default function Guide({ initial, mounted, folded, exit, inspect, seed }: {
  seed?: Shared<'guide'>
  inspect: () => void
  initial: string; mounted: Target[]; folded: boolean; exit: () => void
}) {
  const [goal, setGoal] = useState(seed ? '' : initial || presets['交互实验'])
  const [steps, change] = useState<LessonId[]>(() => seed ? seed.steps.slice(seed.start) : localRoute(initial || presets['交互实验']))
  const [task, start] = useState<GuideTask>()
  const [history, setHistory] = useState(readRoutes)
  const [pending, setPending] = useState(readBookmark)
  const [notice, setNotice] = useState(seed ? '分享路线 · 可编辑，确认后才开始' : '本地推荐 · 可调整顺序和内容')
  const [busy, setBusy] = useState(false)
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => { controller.current?.abort(); controller.current = null }, [])
  function save(ids: LessonId[]) {
    const routes = [{ date: Date.now(), steps: ids }, ...history].slice(0, limits.history)
    setHistory(routes)
    if (!saveRoutes(routes)) setNotice('浏览器未允许保存，历史仅在本次面板内可用。')
  }
  async function plan() {
    if (controller.current || !goal.trim()) return
    const request = new AbortController()
    controller.current = request
    setBusy(true)
    const timer = setTimeout(() => request.abort(), 20000)
    try {
      const response = await fetch(apiUrl(guidePath), { method: 'POST', signal: request.signal,
        ...aiRequestOptions(), body: JSON.stringify({ goal }) })
      if (!response.ok) throw new Error('Unavailable')
      const data = guideResponse.parse(await response.json())
      if (controller.current !== request) return
      change(data.steps)
      setNotice(data.source === 'model' ? '助手规划 · 请确认路线' : '模型未返回有效路线，已使用本地推荐')
    } catch {
      if (controller.current !== request) return
      change(localRoute(goal))
      setNotice('助手暂不可用，已使用本地推荐')
    } finally {
      clearTimeout(timer)
      if (controller.current === request) { controller.current = null; setBusy(false) }
    }
  }
  if (task) return <Journey inspect={inspect} task={task} mounted={mounted} folded={folded} exit={exit} save={save} />
  return <div className={styles.content}>
    <h2>想从哪里开始？</h2>
    <p>选一条本地路线，或写下目标让助手规划。</p>
    {seed && seed.start > 0 && !busy && <div className={styles.readout}>
      <small>分享者停在第 {seed.start + 1} 站，已载入从这里开始的路线。</small>
      <button type="button" onClick={() => { change(seed.steps); setNotice('已载入完整分享路线') }}>载入完整路线</button>
    </div>}
    {!!pending.length && !busy && <div className={styles.readout}>
      <small>上次停在「{lessons[pending[0]].title}」 · 还剩 {pending.length} 站</small>
      <div className={styles.suggestions}>
        <button type="button" onClick={() => { change(pending); setNotice('已载入剩余路线，实验从原版开始') }}>继续上次路线</button>
        <button type="button" onClick={() => { bookmark([]); setPending([]) }}>忘记进度</button>
      </div>
    </div>}
    <fieldset disabled={busy}>
      <div className={styles.suggestions}>{Object.entries(presets).map(([label, preset]) => <button key={label} type="button" onClick={() => {
        setGoal(preset); change(localRoute(preset)); setNotice('本地推荐 · 可调整顺序和内容')
      }}>{label}</button>)}</div>
      <textarea aria-label="导览目标" value={goal} maxLength={300} onChange={e => setGoal(e.target.value)} />
      <button type="button" disabled={!goal.trim()} onClick={() => void plan()}>让助手规划 →</button>
    </fieldset>
    {busy ? <button type="button" onClick={() => { controller.current?.abort(); controller.current = null; setBusy(false) }}>停止规划</button> :
      <div className={styles.route}>
        <small role="status">{notice}</small>
        <RouteEditor steps={steps} change={change} />
        <button type="button" className={styles.primary} disabled={!itinerary.safeParse(steps).success}
          onClick={() => start(createGuideTask(steps, crypto.randomUUID?.() ?? String(performance.now())))}>开始导览 →</button>
        {itinerary.safeParse(steps).success && <ShareLink label="分享路线" data={{ kind: 'guide', steps, start: 0 }} />}
        {history.length > 0 && <details>
          <summary>本机探索历史 · {history.length}</summary>
          {history.map(row => <button type="button" key={row.date} onClick={() => {
            change(row.steps); setNotice('已载入之前完成的路线，请确认后重新开始')
          }}>{new Date(row.date).toLocaleDateString()} · {row.steps.map(id => lessons[id].title).join(' / ')}</button>)}
          <button type="button" onClick={() => { if (saveRoutes([])) { bookmark([]); setHistory([]); setPending([]) } }}>清空本机历史</button>
        </details>}
      </div>}
  </div>
}
