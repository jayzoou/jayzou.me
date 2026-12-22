import ViewSwitch from './ViewSwitch'
import { ArrowLeft, ChevronRight, Compass, Layers, X } from 'lucide-react'
import { useKeyboardViewport } from '../../lib/useKeyboardViewport'
import { site } from '../../../shared/explore/site'
import { readShare, type Shared } from '../../lib/explore/share'
import { getArticle } from '../../content/catalog'
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { articleReading } from '../../lib/explore/articleReading'
import { homeChat } from '../../lib/ai/chatTrace'
import type { ExploreRequest } from '../../lib/explore/entry'
import { createPortal } from 'react-dom'
import { Link, useLocation } from 'react-router-dom'
import { features, type Feature, type FeatureId } from '../../../shared/explore/features'
import { skillsForArticle } from '../../content/skills'
import { articlesPath, askPath, normalizeRoute, skillsPath } from '../../lib/pageRoutes'
import { createExperiment } from '../../lib/explore/experiment'
import { targets, type Target, type Readings } from '../../lib/explore/targets'
import { adapters } from './ExperimentView'
import ExploreOverlay from './ExploreOverlay'
import InsideLink from '../InsideLink'
import Playground from './Playground'
import styles from './Explore.module.css'

type Subject = Feature & { id: FeatureId }
const ArticleFlow = lazy(() => import('./ArticleFlow'))
const ChatFlow = lazy(() => import('./ChatFlow'))
const Guide = lazy(() => import('./Guide'))
const ExploreChat = lazy(() => import('./ExploreChat'))
type View = '观察' | '实验' | '源码'
type Mode = View | '问助手'
type Selection = { feature: Subject; instance?: string; seed?: Shared<'feature'> }
type Tour = string | Shared<'guide'>

// On desktop, making room for the panel rewraps everything above the reader.
// Keep the current heading at the same viewport offset in both directions.
function dockPanel(open: boolean) {
  const id = articleReading.snapshot()?.activeId
  const heading = id ? document.getElementById(id) : null
  const before = heading?.getBoundingClientRect().top
  document.body.classList.toggle(styles.docked, open)
  if (heading && before !== undefined) {
    const shift = heading.getBoundingClientRect().top - before
    if (shift) window.scrollBy({ top: shift, behavior: 'instant' })
  }
}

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

function FeaturePanel({ feature, target, folded, mode, setMode, guide, seed }: {
  guide: (goal: Tour) => void
  seed?: Shared<'feature'>
  feature: Subject; target?: Target; folded: boolean; mode: Mode; setMode: (mode: Mode) => void
}) {
  const [experiment] = useState(() => createExperiment(feature, `${feature.id}-${performance.now()}`, seed))
  const [view, setView] = useState<View | null>(null)
  const [spot, setSpot] = useState(seed?.spot ?? { x: 100, y: -38 })
  return <>
    <ViewSwitch label="拆解视图" options={['观察', '实验', '源码', '问助手'] as const} value={mode} select={tab => {
      if (tab === '问助手' && mode !== '问助手') setView(mode)
      setMode(tab)
    }} />
    {view && <div className={styles.chatPane} hidden={mode !== '问助手'}>
      <Suspense fallback={<p role="status">正在加载拆解助手…</p>}>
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
        <Playground steps={seed?.steps} resume={() => {
          if (seed?.steps) guide({ kind: 'guide', steps: seed.steps, start: 0 })
        }} feature={feature} experiment={experiment} view={adapters[feature.id].view} spot={spot} setSpot={setSpot} />
      </Suspense>}
      {mode === '源码' && <Source feature={feature} />}
    </div>}
  </>
}

function FeatureList({ mounted, choose, guide, inspect, article, close }: { close: () => void; article: () => void; inspect: () => void; guide: () => void; mounted: Target[]; choose: (value: Selection) => void }) {
  const { pathname } = useLocation()
  const path = normalizeRoute(pathname)
  const assistant = path === normalizeRoute(askPath)
  const post = getArticle(pathname)
  const topics = skillsForArticle(pathname)
  const here = post?.status === 'published'
  const inside = assistant ? { to: '/inside/?spot=stream', title: '阿橘是怎么回答问题的？' }
    : path === normalizeRoute(articlesPath) ? { to: '/inside/?spot=vectors', title: '滑到中间，为什么 Agent 排第一？' }
    : here ? { to: '/inside/?spot=highlight', title: '这样的文章是怎么做的？' }
    : path === normalizeRoute(skillsPath) ? { to: '/inside/?spot=curves', title: '这张图谱是怎么画的？' }
    : { to: '/inside/', title: '这个博客是怎么做的？' }
  const chatEntry = <button type="button" className={styles.item} onClick={inspect}>
    <span className={styles.index}>03</span>
    <span><strong>{site.stream.title}</strong><small>流式对话</small>
      <span className={styles.prompt}>阿橘如何查资料、写回复？</span></span>
    <ChevronRight size={17} aria-hidden />
  </button>
  const articleEntry = <button type="button" className={styles.item} onClick={article}>
    <span className={styles.index}>04</span>
    <span><strong>{site.article.title}</strong><small>{here ? '你正在读的这篇' : 'MDX → HTML'}</small>
      <span className={styles.prompt}>{here ? '看看《' + post.title + '》是怎么显示出来的' : site.article.question}</span></span>
    <ChevronRight size={17} aria-hidden />
  </button>
  return <div className={styles.content + ' ' + styles.directory}>
    <h2>想拆开哪一处？</h2>
    <p>点页面编号或选择下方功能。实验在副本中进行，随时可以恢复。</p>
    {path !== '/inside' && <InsideLink summary to={inside.to} onClick={event => {
      if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0) close()
    }}>{inside.title}</InsideLink>}
    <button type="button" className={styles.guide} onClick={guide}>
      <Compass size={18} aria-hidden />智能导览 <span>选一条探索路线</span><ChevronRight size={17} aria-hidden />
    </button>
    {here && articleEntry}
    {assistant && chatEntry}
    {topics.map(topic => <Link key={topic.id} to={skillsPath + '?skill=' + topic.id}>在技能图谱中查看 {topic.label} →</Link>)}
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
            <ChevronRight size={17} aria-hidden />
          </button>)}
      </div>
    })}
    {!assistant && chatEntry}
    {!here && articleEntry}
  </div>
}

export default function ExploreHost({ onClose, request }: { request: ExploreRequest; onClose: () => void }) {
  const mounted = useSyncExternalStore(targets.subscribe, targets.snapshot)
  const home = useSyncExternalStore(homeChat.subscribe, homeChat.snapshot)
  const [seed, setSeed] = useState(() => request.highlight
    ? { kind: 'article', path: request.highlight, view: '实验', lab: '代码高亮', highlight: '高亮', outline: '全部', live: false } satisfies Shared<'article'>
    : request.destination?.kind === 'experiment'
    ? request.destination.seed : request.link && readShare(request.link.hash, request.link.path))
  const [notice, setNotice] = useState(request.insideHint ?? (request.link ? seed
    ? '已打开分享副本 · 可以继续调整' : '链接无效或版本不兼容，请重新选择实验。' : ''))
  const chat = seed && (seed.kind === 'stream' || seed.kind === 'rag' || seed.kind === 'agent') ? seed : undefined
  const [destination] = useState(request.destination)
  const target = destination?.kind === 'observe' ? destination.target : destination
  const initial = target?.kind === 'trace' || target?.kind === 'article' ? target.kind : request.intent
  const [flow, inspect] = useState<ExploreRequest['intent']>(chat ? 'trace' : seed?.kind === 'article' ? 'article' : initial)
  const [lab, setLab] = useState(destination?.kind === 'trace' ? destination.view : undefined)
  const tracing = !!flow
  const [tour, guide] = useState<Tour | undefined>(seed?.kind === 'guide' ? seed : destination?.kind === 'guide' ? destination.goal : undefined)
  const touring = tour !== undefined
  const [selection, choose] = useState<Selection | undefined>(() => {
    if (target?.kind === 'feature') {
      const feature = features.find(item => item.id === target.feature)
      if (feature) return { feature }
    }
    if (seed?.kind !== 'feature') return
    const feature = features.find(item => item.id === seed.feature)
    if (feature) return { feature, seed }
  })
  const [mode, setMode] = useState<Mode>(selection && destination?.kind !== 'observe' ? '实验' : '观察')
  const [folded, fold] = useState(false)
  const { hash, search } = useLocation()
  const fromLesson = hash === '#explore=reply' && new URLSearchParams(search).has('lesson')
  const [expanded, expand] = useState(fromLesson || hash === '#explore=reply-demo' ||
    !!request.highlight || !!request.insideHint || destination?.kind === 'experiment' || destination?.kind === 'feature')
  const panel = useRef<HTMLElement>(null)
  useKeyboardViewport(panel)
  const heading = useRef<HTMLHeadingElement>(null)
  const current = selection && (mounted.find(t => t.instance === selection.instance) ?? mounted.find(t => t.feature === selection.feature.id))
  const selected = selection?.feature
  const asking = !folded && !touring && !tracing && !!selected && mode === '问助手'

  useLayoutEffect(() => {
    if (folded) return
    dockPanel(true)
    return () => dockPanel(false)
  }, [folded])

  useEffect(() => {
    if (request.intent) { setLab(undefined); inspect(request.intent); fold(false) }
  }, [request])
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [selection, touring, flow])
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.isComposing && !event.defaultPrevented && !document.querySelector('dialog[open]')) onClose()
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [onClose])

  function back() {
    if (tracing) inspect(undefined)
    else if (touring) guide(undefined)
    else choose(undefined)
    setLab(undefined)
    setSeed(undefined)
    setNotice('')
  }
  function select(value: Selection) {
    setNotice('')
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
      <ExploreOverlay number={3} target={{ element: home.form, label: '助手输入框' }} select={() => inspect('trace')} />}
    {!tracing && !touring && !folded && (!selected || mode === '观察') && mounted.map(target => {
      const index = features.findIndex(f => f.id === target.feature)
      const feature = features[index]
      if (!feature || (selected && target !== current)) return null
      return <ExploreOverlay key={target.instance} target={target} number={index + 1}
        select={selected ? undefined : () => select({ feature, instance: target.instance })} />
    })}
    <aside ref={panel} className={styles.panel} aria-label="本站幕后 · 拆开看看" data-asking={asking || undefined}
      data-flow={flow === 'trace'} data-article={flow === 'article'} data-folded={folded} data-expanded={expanded}>
      <div className={styles.header}>
        {(selected || touring || tracing) && !folded && <button type="button" aria-label={tracing ? '返回探索' : touring ? '离开导览' : '返回功能列表'} onClick={back}><ArrowLeft size={18} aria-hidden /></button>}
        <h2 ref={heading} tabIndex={-1}>{!folded && !selected && !touring && !tracing && <Layers size={18} aria-hidden />}{flow === 'article' ? '文章生成' : tracing ? 'AI 助手' : touring ? '智能导览' : selected?.title || '本站幕后'}</h2>
        {!folded && <button type="button" className={styles.expand} aria-expanded={expanded} onClick={() => expand(!expanded)}>{expanded ? '半屏' : '展开'}</button>}
        <button type="button" aria-expanded={!folded} onClick={() => fold(!folded)}>{folded ? '继续探索' : '收起'}</button>
        <button type="button" aria-label="退出探索" title="退出探索" onClick={onClose}><X size={20} aria-hidden /></button>
      </div>
      {notice && !folded && <div className={styles.shared} role="status">
        {notice} <button type="button" aria-label={request.insideHint ? '关闭实验提示' : '关闭分享提示'} onClick={() => setNotice('')}><X size={16} aria-hidden /></button>
      </div>}
      {flow === 'article' && <div hidden={folded} className={styles.body}>
        <Suspense fallback={<p role="status">正在打开文章记录…</p>}>
          <ArticleFlow fromFooter={request.trigger?.id === 'explore=highlight'} folded={folded} onFocus={() => {
            if (request.highlight) setNotice('')
            expand(false)
          }} seed={seed?.kind === 'article' ? seed : undefined} />
        </Suspense>
      </div>}
      {flow === 'trace' && <div hidden={folded} className={styles.body}>
        <Suspense fallback={<p role="status">正在打开对话记录…</p>}><ChatFlow key={lab} folded={folded} lab={lab} seed={chat} onFocus={() => expand(false)} home={home} /></Suspense>
      </div>}
      {touring && <div hidden={folded || tracing} className={styles.body}>
        <Suspense fallback={<p role="status">正在准备导览…</p>}>
          <Guide inspect={() => inspect('trace')} initial={typeof tour === 'string' ? tour : ''} seed={typeof tour === 'string' ? undefined : tour} mounted={mounted} folded={folded || tracing} exit={back} />
        </Suspense>
      </div>}
      <div hidden={folded || touring || tracing} className={styles.body}>
        {selected ? <FeaturePanel seed={selection?.seed} key={selected.id} feature={selected} target={current} folded={folded || touring || tracing} guide={guide} mode={mode} setMode={setMode} />
          : <FeatureList close={onClose} article={() => inspect('article')} inspect={() => inspect('trace')} mounted={mounted} choose={select} guide={() => guide('')} />}
      </div>
    </aside>
  </>, document.body)
}
