import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { homeChat } from '../../lib/ai/chatTrace'
import type { ExploreRequest } from '../../lib/explore/entry'
import { createPortal } from 'react-dom'
import { Link, useLocation } from 'react-router-dom'
import { features, type Feature, type FeatureId } from '../../../shared/explore/features'
import { getSkillDestination, skillTopics } from '../../content/skills'
import { normalizeRoute, skillsPath } from '../../lib/pageRoutes'
import { createExperiment } from '../../lib/explore/experiment'
import { targets, type Target, type Readings } from '../../lib/explore/targets'
import { adapters } from './ExperimentView'
import ExploreOverlay from './ExploreOverlay'
import Playground from './Playground'
import styles from './Explore.module.css'

type Subject = Feature & { id: FeatureId }
const ChatFlow = lazy(() => import('./ChatFlow'))
const Guide = lazy(() => import('./Guide'))
const ExploreChat = lazy(() => import('./ExploreChat'))
type View = '观察' | '实验' | '源码'
type Mode = View | '问助手'
type Selection = { feature: Subject; instance?: string }

function Readout({ target }: { target: Target }) {
  const [values, setValues] = useState<Readings>({})
  useEffect(() => target.observe(setValues), [target])
  return <section className={styles.readout}>
    <div className={styles.row}>
      <span className={styles.live}>实时 · {target.label}</span>
      <button type="button" onClick={() => target.element.scrollIntoView({ block: 'center' })}>定位原件</button>
    </div>
    {!Object.keys(values).length && <p>移动鼠标查看实时数据。触屏设备可以在实验中拖动光点。</p>}
    <dl>{Object.entries(values).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
  </section>
}

function Source({ feature }: { feature: Subject }) {
  const [text, setText] = useState('正在加载源码…')
  useEffect(() => {
    let active = true
    void adapters[feature.id].source().then(result => {
      if (active) setText(result.default)
    }, () => { if (active) setText('源码加载失败，请重新打开。') })
    return () => { active = false }
  }, [feature])
  return <>
    <h3>{feature.source.label}</h3>
    <small>{feature.source.file}</small>
    <pre tabIndex={0}><code>{text}</code></pre>
  </>
}

function FeaturePanel({ feature, target, folded, mode, setMode, guide }: {
  guide: (goal: string) => void
  feature: Subject; target?: Target; folded: boolean; mode: Mode; setMode: (mode: Mode) => void
}) {
  const [experiment] = useState(() => createExperiment(feature, `${feature.id}-${performance.now()}`))
  const [view, setView] = useState<View | null>(null)
  const [spot, setSpot] = useState({ x: 100, y: -38 })
  return <>
    <div className={styles.tabs} role="group" aria-label="拆解视图">
      {(['观察', '实验', '源码', '问助手'] as const).map(tab =>
        <button type="button" key={tab} aria-pressed={mode === tab} onClick={() => {
          if (tab === '问助手' && mode !== '问助手') setView(mode)
          setMode(tab)
        }}>{tab}</button>)}
    </div>
    {view && <div className={styles.content} hidden={mode !== '问助手'}>
      <Suspense fallback={<p role="status">正在连接 Jay 的助手…</p>}>
        <ExploreChat key={target?.instance ?? 'standalone'} feature={feature} experiment={experiment} guide={guide}
          target={target?.label ?? '独立实验'} mode={view} openExperiment={() => setMode('实验')} spot={spot} visible={!folded && mode === '问助手'} />
      </Suspense>
    </div>}
    {mode !== '问助手' && <div className={styles.content} key={mode}>
      {mode === '观察' && <>
        <h2>{feature.question}</h2>
        <p>{feature.guide}</p>
        {!folded && (target ? <Readout key={target.instance} target={target} /> : <p role="status">当前页面没有可观察的原件，仍可使用独立实验。</p>)}
        <button type="button" className={styles.primary} onClick={() => setMode('实验')}>动手试试 <span>→</span></button>
        <h3>设计手记</h3>
        <p>{feature.note}</p>
        {feature.link && <Link to={feature.link.path}>{feature.link.label} →</Link>}
      </>}
      {mode === '实验' && <Suspense fallback={<p role="status">正在准备实验…</p>}>
        <Playground feature={feature} experiment={experiment} view={adapters[feature.id].view} spot={spot} setSpot={setSpot} />
      </Suspense>}
      {mode === '源码' && <Source feature={feature} />}
    </div>}
  </>
}

function FeatureList({ mounted, choose, guide, inspect }: { inspect: () => void; guide: () => void; mounted: Target[]; choose: (value: Selection) => void }) {
  const { pathname } = useLocation()
  const topic = Object.values(skillTopics).flat().find(t => t.reference && 'article' in t.reference &&
    normalizeRoute(t.reference.article) === normalizeRoute(pathname) && getSkillDestination(t))
  return <div className={styles.content}>
    <h2>想拆开哪一处？</h2>
    <p>选择页面上的编号，或从这里开始。实验只改变副本，随时可以恢复。</p>
    <button type="button" className={styles.primary} onClick={guide}>智能导览 <span>选一条探索路线 →</span></button>
    {topic && <Link to={skillsPath + '?skill=' + topic.id}>在技能图谱中查看 {topic.label} →</Link>}
    {features.map((feature, index) => {
      const instances = mounted.filter(t => t.feature === feature.id)
      return <div key={feature.id}>
        {(instances.length ? instances : [undefined]).map(target =>
          <button type="button" key={target?.instance || feature.id} className={styles.item}
            onClick={() => choose({ feature, instance: target?.instance })}>
            <span className={styles.index}>{String(index + 1).padStart(2, '0')}</span>
            <span><strong>{feature.title}</strong><small>{target?.label ?? '独立实验'}</small>
              <span className={styles.prompt}>{feature.question}</span>
            </span>
            <span aria-hidden="true">→</span>
          </button>)}
      </div>
    })}
    <button type="button" className={styles.item} onClick={inspect}>
      <span className={styles.index}>03</span>
      <span><strong>AI 助手</strong><small>流式对话</small>
        <span className={styles.prompt}>从 RAG 检索、工具调用到逐段显示</span></span>
      <span aria-hidden="true">→</span>
    </button>
  </div>
}

export default function ExploreHost({ onClose, request }: { request: ExploreRequest; onClose: () => void }) {
  const mounted = useSyncExternalStore(targets.subscribe, targets.snapshot)
  const home = useSyncExternalStore(homeChat.subscribe, homeChat.snapshot)
  const [tracing, inspect] = useState(request.intent === 'trace')
  const [tour, guide] = useState<string>()
  const touring = tour !== undefined
  const [selection, choose] = useState<Selection>()
  const [mode, setMode] = useState<Mode>('观察')
  const [folded, fold] = useState(false)
  const [expanded, expand] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const current = selection && (mounted.find(t => t.instance === selection.instance) ?? mounted.find(t => t.feature === selection.feature.id))
  const selected = selection?.feature

  useEffect(() => {
    if (request.intent === 'trace') { inspect(true); fold(false) }
  }, [request])
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [selection, touring, tracing])
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('dialog[open]')) onClose()
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [onClose])

  function select(value: Selection) {
    const el = mounted.find(t => t.instance === value.instance)?.element
    if (el) {
      const rect = el.getBoundingClientRect()
      if (rect.bottom < 0 || rect.top > window.innerHeight) el.scrollIntoView({ block: 'center' })
    }
    setMode(el ? '观察' : '实验')
    choose(value)
  }

  return createPortal(<>
    {home && !touring && !folded && !selected && !tracing && !home.conversation &&
      <ExploreOverlay number={3} target={{ element: home.form, label: '助手输入框' }} select={() => inspect(true)} />}
    {!tracing && !touring && !folded && (!selected || mode === '观察') && mounted.map(target => {
      const index = features.findIndex(f => f.id === target.feature)
      const feature = features[index]
      if (!feature || (selected && target !== current)) return null
      return <ExploreOverlay key={target.instance} target={target} number={index + 1}
        select={selected ? undefined : () => select({ feature, instance: target.instance })} />
    })}
    <aside className={styles.panel} aria-label="拆开看看" data-flow={tracing} data-folded={folded} data-expanded={expanded}>
      <div className={styles.header}>
        {(selected || touring || tracing) && !folded && <button type="button" aria-label={tracing ? '返回探索' : touring ? '离开导览' : '返回功能列表'} onClick={() => tracing ? inspect(false) : touring ? guide(undefined) : choose(undefined)}>←</button>}
        <h2 ref={heading} tabIndex={-1}>{tracing ? 'AI 助手' : touring ? '智能导览' : selected?.title || '拆开看看'}</h2>
        {!folded && <button type="button" className={styles.expand} onClick={() => expand(!expanded)}>{expanded ? '半屏' : '展开'}</button>}
        <button type="button" onClick={() => fold(!folded)}>{folded ? '继续探索' : '收起'}</button>
        <button type="button" aria-label="退出探索" onClick={onClose}>×</button>
      </div>
      {tracing && !folded && <div className={styles.body}>
        <Suspense fallback={<p role="status">正在打开对话记录…</p>}><ChatFlow onFocus={() => expand(false)} home={home} /></Suspense>
      </div>}
      {touring && <div hidden={folded || tracing} className={styles.body}>
        <Suspense fallback={<p role="status">正在准备导览…</p>}>
          <Guide inspect={() => inspect(true)} initial={tour} mounted={mounted} folded={folded || tracing} exit={() => guide(undefined)} />
        </Suspense>
      </div>}
      <div hidden={folded || touring || tracing} className={styles.body}>
        {selected ? <FeaturePanel key={selected.id} feature={selected} target={current} folded={folded || touring || tracing} guide={guide} mode={mode} setMode={setMode} />
          : <FeatureList inspect={() => inspect(true)} mounted={mounted} choose={select} guide={() => guide('')} />}
      </div>
    </aside>
  </>, document.body)
}
