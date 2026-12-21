import { ArrowLeft, ArrowRight, Check, ChevronRight, Link2, List, Network, Rows3 } from 'lucide-react'
import { useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useLocation, useNavigate, useNavigationType, useSearchParams } from 'react-router-dom'
import { skillDirections, type SkillDirection } from '../../content/skillDirections'
import { featuredSkills, getSkillSelection, skillResource, skillTopics, type SkillTopic } from '../../content/skills'
import { ExploreActive } from '../../lib/explore/entry'
import { skillPath, type SkillView } from '../../lib/skillNavigation'
import { useClipboardFeedback } from '../../lib/useClipboardFeedback'
import { useHydrated } from '../../lib/useHydrated'
import Button from '../ui/Button'
import RelatedTools from '../uses/RelatedTools'
import SkillCanvas from './SkillCanvas'
import styles from './SkillMap.module.css'

const topicCount = Object.values(skillTopics).flat().length
// The two-column graph needs a 63rem container plus 4rem of page gutters.
const smallScreen = '(width < 67rem)'
function subscribe(change: () => void) {
  const media = window.matchMedia(smallScreen)
  media.addEventListener('change', change)
  return () => media.removeEventListener('change', change)
}
const views = [
  { id: 'quick', label: '速览', icon: Rows3 },
  { id: 'graph', label: '图谱', icon: Network },
  { id: 'list', label: '列表', icon: List },
] as const

type Selection = { topic: SkillTopic; view: SkillView; expanded?: boolean }
type Select = (id?: string) => void

function CopySkill({ topic, view, expanded }: Selection) {
  const { state, copy } = useClipboardFeedback()
  const url = skillPath(topic.id, view, expanded)
  return <Button className={styles.copy} aria-label={'复制' + topic.label + '链接'}
    onClick={() => void copy(new URL(url, window.location.origin).href)}>
    {state === 'copied' ? <Check size={15} aria-hidden /> : <Link2 size={15} aria-hidden />}
    <span aria-live="polite">{state === 'copied' ? '已复制' : state === 'failed' ? '复制失败' : '复制链接'}</span>
  </Button>
}

// The router restores the scroll offset. Restore the exact entry's open section and focus too.
const visits = new Map<string, { topic: string; href: string }>()

function Resources({ topic, view, expanded }: Selection) {
  const state = { fromSkill: { id: topic.id, view, expanded } }
  const links = topic.resources.map(resource => {
    const { kind, path, series } = skillResource(resource)
    return <div className={styles.resource} key={path}>
      <Link to={path} state={state}>
        <span><small>{kind}{series && ' · ' + series.countLabel}</small>{resource.label}</span>
        <ArrowRight size={16} aria-hidden />
      </Link>
      {series && <div className={styles.chapters} role="group" aria-label={series.title}>
        {series.members.map(article => <Link key={article.path} state={state} to={article.path + '/'}>{article.series?.topic}</Link>)}
      </div>}
    </div>
  })
  return <div className={styles.resources}>
    {links.slice(0, 2)}
    {links.length > 2 && <details><summary>更多案例（{links.length - 2}）</summary>{links.slice(2)}</details>}
  </div>
}

function SkillList({ selected, select }: { selected?: string; select: Select }) {
  const ready = useHydrated()
  return <div className={styles.list} role="region" aria-label="技能列表">
    {skillDirections.map(direction => <section key={direction.id} className={styles.listGroup} data-direction={direction.id}>
      <h2 aria-current={selected === direction.id || undefined} tabIndex={-1}>
        {direction.label}<span>{skillTopics[direction.id].length} 项</span>
      </h2>
      <ul>
        {skillTopics[direction.id].map(topic => <li key={topic.id} data-entry={topic.id} aria-current={selected === topic.id || undefined} tabIndex={-1}>
          <div className={styles.row}>
            <h3>{ready ? <button type="button" onClick={() => select(topic.id)}>{topic.label}<ChevronRight size={15} aria-hidden /></button> : topic.label}</h3>
            {ready && <CopySkill topic={topic} view="list" />}
          </div>
          <p>{topic.description}</p>
          <Resources topic={topic} view="list" />
          <RelatedTools kind="skill" id={topic.id} />
        </li>)}
      </ul>
    </section>)}
  </div>
}

function Directions({ current, select }: { current?: SkillDirection; select: Select }) {
  return <div className={styles.directions} role="group" aria-label="切换方向">
    {skillDirections.map(item => <button type="button" key={item.id} data-direction={item.id}
      aria-pressed={current === item} onClick={() => select(item.id)}>
      {item.label}<span>{skillTopics[item.id].length} 项</span><ChevronRight size={15} aria-hidden />
    </button>)}
  </div>
}

function TopicDetail({ topic, select, ...context }: Selection & { select: Select }) {
  const related = getSkillSelection(topic.related.id).topic
  return <>
    <div className={styles.row}>
      <h2>{topic.label}</h2>
      <CopySkill topic={topic} {...context} />
    </div>
    <p>{topic.description}</p>
    <Resources topic={topic} {...context} />
    <RelatedTools kind="skill" id={topic.id} />
    {related && <button type="button" className={styles.related} onClick={() => select(related.id)}>
      {topic.related.reason}<strong>{related.label} <ArrowRight size={14} aria-hidden /></strong>
    </button>}
  </>
}

export default function SkillMapPage() {
  const ready = useHydrated()
  const narrow = useSyncExternalStore(subscribe, () => window.matchMedia(smallScreen).matches, () => false)
  const exploring = useContext(ExploreActive)
  const [initialExplore] = useState(exploring)
  const [search] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const navigation = useNavigationType()
  const mode = ready && search.get('view')
  const defaultView = narrow && !initialExplore ? 'quick' : 'graph'
  const view = views.find(item => item.id === mode)?.id ?? defaultView
  const quick = view === 'quick'
  const selection = getSkillSelection(ready ? search.get('skill') : null)
  const direction = selection.direction ?? (quick ? skillDirections[0] : undefined)
  const topic = selection.topic ?? (quick && direction ? featuredSkills(direction.id)[0] : undefined)
  const expanded = !!direction && (!topic || !topic.featured || search.get('branch') === 'all')
  const branch = expanded ? direction : undefined
  const viewport = useRef<HTMLDivElement>(null)
  const page = useRef<HTMLElement>(null)
  const detail = useRef<HTMLElement>(null)
  const action = useRef<'select' | 'view' | 'related' | undefined>(undefined)

  useEffect(() => {
    if (!ready) return
    const intent = action.current
    action.current = undefined
    const visit = navigation === 'POP' ? visits.get(location.key) : undefined
    // A list can open a different topic from the one that was highlighted on arrival.
    if (visit && view === 'list' && visit.topic !== topic?.id) {
      void navigate(skillPath(visit.topic, 'list'), {
        replace: true, preventScrollReset: true, state: { focusSkillLink: visit.href },
      })
      return
    }
    const href = visit?.href ?? location.state?.focusSkillLink
    if (href) {
      const entry = Array.from(page.current?.querySelectorAll<HTMLElement>('[data-entry]') ?? [])
        .find(item => item.dataset.entry === topic?.id)
      const link = Array.from(entry?.querySelectorAll('a') ?? []).find(item => item.href === href)
      if (link) {
        const more = link.closest('details')
        if (more) more.open = true
        link.focus({ preventScroll: true })
        link.scrollIntoView({ block: 'nearest' })
        return
      }
    }
    if (view === 'list') {
      const item = page.current?.querySelector<HTMLElement>('[aria-current="true"]')
      if (intent || location.state?.returnToSkill) item?.focus({ preventScroll: true })
      item?.scrollIntoView({ block: topic ? 'nearest' : 'start' })
    } else if (intent === 'view') {
      page.current?.scrollIntoView({ block: 'start' })
      viewport.current?.querySelector<HTMLElement>('[data-skill][aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' })
    } else if (intent || location.state?.returnToSkill) {
      if (topic) {
        if (intent === 'related' || location.state?.returnToSkill) detail.current?.focus({ preventScroll: true })
        const box = detail.current?.getBoundingClientRect()
        if (box && (box.top < 0 || box.bottom > window.innerHeight)) {
          detail.current?.scrollIntoView({ block: quick || box.height > window.innerHeight ? 'start' : 'nearest' })
        }
      } else if (!direction) viewport.current?.focus()
    }
  }, [ready, location, navigation, navigate, view, topic, direction, quick])

  function change(id: string | undefined, nextView: SkillView, intent: 'select' | 'view' | 'related') {
    const next = getSkillSelection(id ?? null)
    const keep = !!branch && branch === next.direction && next.topic?.featured && !quick
    action.current = intent
    void navigate(skillPath(id, nextView === defaultView && !initialExplore ? undefined : nextView, keep),
      { replace: true, preventScrollReset: true })
  }
  const select: Select = id => change(id, view, 'select')
  const selected = selection.topic?.id ?? selection.direction?.id
  return <section ref={page} className={styles.page} aria-labelledby="skill-map-title" data-skill-palette
    onClick={event => {
      const link = event.target instanceof Element && event.target.closest('a')
      if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
      const id = link.closest<HTMLElement>('[data-entry]')?.dataset.entry
      if (!id) return
      visits.set(location.key, { topic: id, href: link.href })
      if (visits.size > 32) visits.delete(visits.keys().next().value!)
    }}>
    <header className={styles.heading} data-sticky={view === 'list' || undefined}>
      <h1 id="skill-map-title">技能图谱</h1>
      {ready && <div className={styles.views} aria-label="浏览方式" role="group">
        {views.map(({ id, label, icon: Icon }) => <Button key={id} aria-pressed={view === id}
          onClick={() => change(selected, id, 'view')}><Icon size={16} aria-hidden />{label}</Button>)}
      </div>}
      {ready && view === 'list' && <Directions current={direction} select={select} />}
    </header>
    <p className={styles.summary}>
      {skillDirections.length} 个方向 · {topicCount} 项技能
      {ready && view === 'graph' && <Link to="/inside/?spot=curves">这些线怎么画的？</Link>}
    </p>
    {!ready || view === 'list' ? <SkillList selected={selected} select={id => change(id, defaultView, 'view')} /> :
      <div className={quick ? styles.quick : styles.workbench}>
        {quick ? <Directions current={direction} select={select} /> :
          <SkillCanvas viewport={viewport} direction={branch} topic={topic} select={select} />}
        <aside ref={detail} className={styles.detail} tabIndex={-1} aria-label="技能详情"
          data-entry={topic?.id} data-direction={direction?.id}>
          <div aria-live="polite">
            {topic ? <TopicDetail key={topic.id} topic={topic} view={view} expanded={!!branch && !quick}
              select={id => change(id, view, 'related')} /> :
              <>
                <h2>{direction?.label ?? '从一个问题开始'}</h2>
                <p>{direction ? '选择技能，看看它用在了哪里。' : '点方向展开全部技能，或试试这两个例子。'}</p>
                {!direction && <div className={styles.examples}>
                  <button type="button" onClick={() => change('binary-search', view, 'related')}>目录怎么知道我读到哪一节？<span>二分查找 →</span></button>
                  <button type="button" onClick={() => change('sse', view, 'related')}>项目动态为什么会自己更新？<span>SSE →</span></button>
                </div>}
              </>}
          </div>
          {!quick && direction && <Button className={styles.back} onClick={() => select()}><ArrowLeft size={15} aria-hidden />返回总览</Button>}
          {!quick && !topic && <Directions current={branch} select={select} />}
        </aside>
        {quick && direction && <div className={styles.siblings} role="group" aria-label={direction.label + '技能'} data-direction={direction.id}>
          {skillTopics[direction.id].map(item => <button type="button" key={item.id} aria-pressed={topic === item}
            onClick={() => select(item.id)}>{item.label}</button>)}
        </div>}
      </div>}
  </section>
}
