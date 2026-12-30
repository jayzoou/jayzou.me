import { verifications } from '../../../shared/ai/activities'
import { ExperimentButton } from '../ai/Verification'
import { askPath } from '../../lib/pageRoutes'
import { getArticleEntry } from '../../content/catalog'
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeft, ArrowRight, BookOpen, ChevronDown, ChevronRight, Code2,
  FlaskConical, Layers3, Lightbulb, Link2, Maximize2, MessageCircle, X,
} from 'lucide-react'

import type { LessonNode, LessonPath, LessonView } from '../../../shared/ai/lesson'
import type { LessonExperiment } from '../../../shared/ai/lessonHistory'
import { useClipboardFeedback } from '../../lib/useClipboardFeedback'
import { useLessonSession, type TutorThread } from '../../lib/ai/lessonSession'
import FlowMap, { type Branch, type Lane } from './FlowMap'
import CodeReader from './CodeReader'
import CodeCompare from './CodeCompare'
import CatFace from '../CatFace'
import styles from './Panorama.module.css'

const Tutor = lazy(() => import('./LessonTutor'))
const name = (n: LessonNode, tech: boolean) => tech ? n.name : n.label
const cat = <svg viewBox="0 0 64 64" width="24" height="24" aria-hidden="true"><CatFace/></svg>

type Update<E> = (patch: Partial<LessonView<E>>, replace?: boolean) => void
export type LabProps<E> = {
  view: LessonView<E>; change: (value: E) => void; inspect: (id: string) => void
}
export type PanoramaCourse<E extends LessonExperiment> = {
  id: string; title: string; intro: ReactNode; revision: string; project: string; helpPath: string
  paths: LessonPath[]; build?: LessonNode[]
  initialView: LessonView<E>
  encodeView: (view: LessonView<E>) => string
  decodeView: (hash: string) => LessonView<E> | undefined
  selectNode: (view: LessonView<E>, id?: string, wire?: boolean) => LessonView<E>
  lanes: (path: LessonPath) => Lane[]
  label: (view: LessonView<E>) => string
  legend: (path: LessonPath) => string
  code: Record<string, () => Promise<[string, string][][]>>
  compareStep?: (node: LessonNode, step: number) => number
  guideHint: (node: LessonNode, experiment: E) => ReactNode
  payload: (name: string, experiment: E) => string
  nodeLab: (props: LabProps<E> & { node: LessonNode }) => ReactNode
  player?: (props: LabProps<E>) => ReactNode
  branches?: (path: LessonPath) => Branch[] | undefined
  progress?: (view: LessonView<E>) => Record<string,'done'|'error'> | undefined
  compareLabel?: string
  cursor?: (view: LessonView<E>) => string | undefined
  supplement?: (path: LessonPath) => { title: string; content: ReactNode } | undefined
  supplementAnchor?: string
  opening?: (openLab: (path: string, patch: Partial<E>) => void) => ReactNode
}
function NodePanel<E extends LessonExperiment>({ course, node, context, view, update, order, close, session, resumeLine, chat, setChat }: {
  context?: string
  session: TutorThread; resumeLine?: number
  course: PanoramaCourse<E>; node: LessonNode; view: LessonView<E>; update: Update<E>; order: LessonNode[]; close: () => void
  chat: boolean; setChat: (open: boolean) => void
}) {
  const { revision, code, payload, selectNode } = course
  const { technical, expanded, experiment, step, guide, wire } = view
  const index = order.indexOf(node)
  const prev = order[index - 1]
  const next = order[index + 1]
  const section = node.steps[step]
  const path = course.paths.find(p => p.id === view.path)!
  const lane = course.lanes(path).find(l => l.id === node.lane)
  const [file, setFile] = useState(() => !!resumeLine && (resumeLine < section.start || resumeLine > section.end))
  const [line, setLine] = useState(resumeLine)
  const revealChat = useRef(false)
  const [counter, setCounter] = useState(false)
  const [tipOpen, setTipOpen] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const source = useRef<HTMLDivElement>(null)
  const chatBox = useRef<HTMLDivElement>(null)
  const choose = (i: number) => {
    setFile(false); setLine(undefined)
    update({ step: i, expanded: true, technical: true })
  }
  useEffect(() => {
    const el = panel.current
    if (!el) return
    if (expanded && node.anchor && window.location.hash === '#' + node.anchor) {
      source.current?.scrollIntoView({ block: 'start' })
      return
    }
    const host = el.closest('[data-course]')
    if (expanded || (host && host.clientWidth < 760)) el.scrollIntoView({ block: 'start' })
  }, [expanded, node.anchor])
  useEffect(() => {
    if (chat && revealChat.current) chatBox.current?.scrollIntoView({ block: 'nearest' })
    revealChat.current = false
  }, [chat, line])
  const showCode = () => update({ expanded: true, technical: true, wire: false })
  const [a,b] = node.focus
  const otherIndex = course.compareStep?.(node, step) ?? -1
  const other = node.steps[otherIndex]
  const loader = (file: string) => code['/pages/posts/ai/' + course.id + '/' + file + '.txt']
  const verification = Object.values(verifications).find(item => item.anchor === node.anchor)
  return <div className={styles.panel} ref={panel} data-detail="" data-expanded={expanded} role="region" aria-label="节点讲解">
    <div className={styles.between} data-header="">
      <div>
        {context && <div className={styles.context}>{context}</div>}
        <span className={styles.tag} style={{ color: lane?.color }}>{lane?.title} / {lane?.subtitle}</span>
      </div>
      <button className={styles.icon} onClick={close} aria-label={expanded ? '返回节点' : '关闭讲解'}>
        {expanded ? <><ArrowLeft size={15}/> 返回节点</> : <X size={18}/>}
      </button>
    </div>
    <div className={styles.panelTitle}>{name(node, technical)}
      <small>{index + 1} / {order.length}</small>
    </div>
    {guide && <div className={styles.guide}>{cat}<span>{course.guideHint(node, experiment)}</span></div>}
    <p>{technical ? node.technical : node.plain}</p>
    <div className={styles.tip}>
      <button type="button" aria-expanded={tipOpen} onClick={() => setTipOpen(!tipOpen)}>
        <Lightbulb size={16} aria-hidden="true"/><span>{node.tip.question}</span><ChevronDown size={15} aria-hidden="true"/>
      </button>
      {tipOpen && <div>
        <p>{node.tip.answer}</p>
        {(!expanded || step !== node.tip.step) && <button type="button" className={styles.link}
          onClick={() => choose(node.tip.step)}>
          <Code2 size={14}/>查看代码 · {node.steps[node.tip.step].label}<ArrowRight size={14}/>
        </button>}
      </div>}
    </div>
    {expanded && <><div className={styles.steps} aria-label="实现步骤">
      {node.steps.map((item, i) => <button key={item.label} aria-pressed={i === step} onClick={() => choose(i)}>{i+1} · {item.label}</button>)}
    </div><p>{section.why}</p></>}
    {technical && <div className={styles.source} ref={source} data-lab-anchor="">
      {expanded && <div className={styles.between}><small>{course.project} · {revision} 点行号可提问</small>
        <button onClick={() => { setFile(!file); setLine(undefined) }}>{file ? '回到关键行' : '完整文件'} <Code2 size={14}/></button></div>}
      <CodeCompare label={course.compareLabel} reference={expanded && other && !file && <CodeReader key={other.file} file={other.file}
        load={loader(other.file)} from={other.start} to={other.end} onSelect={n => {
          revealChat.current = true
          setLine(n)
          setChat(true)
          update({ step: otherIndex })
        }}/>}>
      <CodeReader key={section.file} load={loader(section.file)}
        file={section.file} full={file} compact={!expanded}
        from={expanded || step !== node.initial ? section.start : a} to={expanded || step !== node.initial ? section.end : b}
        selected={line} onSelect={expanded ? n => {
          revealChat.current = true
          setLine(line === n ? undefined : n)
          setChat(true)
        } : undefined}/>
      </CodeCompare>
    </div>}
    {node.payload && <div className={styles.data}>
      <button aria-expanded={wire} onClick={() => update({ wire: !wire }, true)}>
        <ChevronRight size={14}/> 查看传递数据 · {node.payload}
      </button>
      {wire && <><small>教学样本 · 字段示意</small><pre>{payload(node.payload, experiment)}</pre></>}
    </div>}
    {course.nodeLab({ node, view, change: experiment => update({ experiment }, true), inspect: id => update(selectNode(view, id)) })}
    {verification && <ExperimentButton target={verification} compact />}
    {counter && <p className={styles.counter}>作者反例 {node.counter}</p>}
    <div className={styles.between} data-actions="">
      {!expanded && <button className={styles.primary} onClick={showCode}>{technical ? '展开实现' : '看看代码'} <Maximize2 size={13}/></button>}
      {expanded && prev && <button onClick={() => update(selectNode(view, prev.id))}><ArrowLeft size={14}/>{prev.name}</button>}
      {next ? <button className={styles.link} onClick={() => update(selectNode(view, next.id))}>下一步 · {name(next, technical)} <ArrowRight size={14}/></button>
        : <button onClick={() => update(selectNode(view))}>完成，回到全景</button>}
    </div>
    <div className={styles.coach} ref={chatBox}>
      <div className={styles.between}>
        <button className={styles.cat} onClick={() => {
          revealChat.current = !chat
          setChat(!chat)
        }} aria-expanded={chat}>{cat}{chat ? '收起对话' : '问阿橘'} <MessageCircle size={14}/></button>
        <button aria-pressed={counter} onClick={() => setCounter(!counter)}>{counter ? '收起反例' : '举个反例'}</button>
      </div>
      {chat && <Suspense fallback={<span role="status">正在打开阿橘…</span>}>
        <Tutor helpPath={course.helpPath} path={path.title} node={node} technical={technical}
          {...session} line={line} step={step} experiment={experiment}/>
      </Suspense>}
    </div>
  </div>
}

export default function PanoramaLesson<E extends LessonExperiment>({ course }: { course: PanoramaCourse<E> }) {
  const { paths, build, initialView, selectNode, encodeView, decodeView, supplementAnchor } = course
  const shell = 'jay.' + course.id + '.depth'
  const location = useLocation()
  const navigate = useNavigate()
  const [ready, setReady] = useState(false)
  const [preferCode, setPreferCode] = useState(false)
  const [record, setRecord] = useState(false)
  const [invalid, setInvalid] = useState(false)
  const [link, setLink] = useState('')
  const { state, copy } = useClipboardFeedback()
  const root = useRef<HTMLElement>(null)
  const restoreFocus = useRef<string | undefined>(undefined)
  const { resumeHash, generation, thread, mode, remember, setLocal } = useLessonSession('jay.' + course.id + '.learning.v1', course.revision, decodeView)
  const hash = location.hash || resumeHash || ''
  const lab = ready && course.player && paths.find(item => hash === '#lab-' + item.id)
  const routeView = useMemo(() => {
    if (lab) return { ...initialView, path: lab.id, technical: preferCode }
    const decoded = ready ? decodeView(hash) : undefined
    if (!decoded) return { ...initialView, technical: preferCode }
    // A chapter link can open its source without changing the reader's saved
    // preference. Shared snapshots always carry their own display settings.
    if (decoded.node && !hash.includes('=') && new URLSearchParams(location.search).get('view') === 'code') {
      return { ...decoded, technical: true, expanded: true }
    }
    return decoded
  }, [hash, ready, preferCode, initialView, decodeView, lab, location.search])
  // Router transitions may commit after the next input. Keep controlled replay
  // sliders and toggles synchronous, then hand back to the committed URL.
  const [preview, setPreview] = useState<{ key: string; value: LessonView<E> }>()
  const view = preview?.key === location.key ? preview.value : routeView
  useEffect(() => { setPreview(undefined) }, [location.key])
  const { technical, expanded, guide } = view
  const path = paths.find(p => p.id === view.path) ?? paths[0]
  const node = path.nodes.find(n => n.id === view.node)
  useEffect(() => {
    const anchor = node?.anchor
    if (expanded || !anchor || hash !== '#' + anchor) return
    const frame = requestAnimationFrame(() => document.getElementById(anchor)?.scrollIntoView({ block: 'center' }))
    return () => cancelAnimationFrame(frame)
  }, [hash, node, expanded])
  const [chat, setChat] = useState<boolean>()
  const last = thread?.records.at(-1)?.turn
  const resumeLine = expanded && hash === resumeHash && node && last?.node === node.id
    && last.location.startsWith(node.steps[view.step].file + '#')
    ? Number(last.location.split('#')[1]) || undefined : undefined
  const order = view.build && technical && build ? build : path.nodes
  const supplement = course.supplement?.(path)
  const update: Update<E> = useCallback((patch, replace = false) => {
    const value = { ...view, ...patch }
    if (course.player && patch.experiment && replace) setPreview({ key: location.key, value })
    setInvalid(false)
    void navigate({ pathname: location.pathname, search: location.search, hash: encodeView(value) },
      { replace, state: location.state, preventScrollReset: true })
  }, [view, navigate, location, encodeView, course.player])
  useEffect(() => {
    try { setPreferCode(localStorage.getItem(shell) === 'code') } catch { /* storage is optional */ }
    setReady(true)
  }, [shell])
  useEffect(() => {
    setInvalid(location.hash.startsWith('#' + course.id + '=') && !decodeView(location.hash))
    if (supplementAnchor && location.hash === '#' + supplementAnchor) setRecord(true)
  }, [location.hash, course.id, decodeView, supplementAnchor])
  // The heading is already in the DOM while its experiment is hidden. Wait for
  // React to commit the expanded section before computing the scroll position.
  useLayoutEffect(() => {
    if (!record || !supplementAnchor || location.hash !== '#' + supplementAnchor) return
    document.getElementById(supplementAnchor)?.scrollIntoView()
  }, [record, location.hash, supplementAnchor])
  const chooseMode = (value: boolean) => {
    try { localStorage.setItem(shell, value ? 'code' : 'plain') } catch { /* storage is optional */ }
    setPreferCode(value)
    update({ technical: value, expanded: value && expanded, build: value && view.build })
  }
  const close = useCallback(() => {
    // React Router writes the hash before its transition commits. A rapid Escape
    // following “返回节点” must dismiss the node, not repeat the previous step.
    const current = decodeView(window.location.hash) ?? view
    restoreFocus.current = current.node
    update(current.expanded ? { ...current, expanded: false } : selectNode(current))
  }, [view, update, decodeView, selectNode])
  useLayoutEffect(() => {
    if (!restoreFocus.current || expanded) return
    const button = root.current?.querySelector<HTMLButtonElement>('[data-stop="' + restoreFocus.current + '"]')
    button?.focus({ preventScroll: true })
    button?.scrollIntoView({ block: 'nearest' })
    restoreFocus.current = undefined
  }, [expanded, node])
  useEffect(() => {
    if (!node) return
    // A dismissed view may have just unmounted the element holding keyboard focus.
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (event.target !== document.body && !root.current?.contains(event.target as Node)) return
      event.preventDefault()
      close()
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [node, close])
  const entry = ready && node?.anchor && location.hash === '#' + node.anchor ? getArticleEntry(location.pathname) : undefined
  const context = entry?.article.part && entry.article.startAt === node?.anchor
    ? entry.category.label + ' · ' + entry.article.part : undefined
  const panel = node && <NodePanel course={course} key={node.id + generation} node={node} context={context} view={view} update={update} order={order}
    close={close} resumeLine={resumeLine} chat={chat ?? !!resumeHash} setChat={setChat}
    session={{ thread, mode, remember: value => remember(value, encodeView(view)),
      setLocal: value => setLocal(value, encodeView(view)) }}/>
  const steps = path.nodes.map(n => ({
    ...n, caption: name(n, technical), detail: technical ? n.steps[n.initial].file.split('/').pop()! : n.name, connection: n.payload,
  }))
  return <section ref={root} className={styles.course} data-course="" aria-label={course.title}>
    {course.opening && <div className={styles.opening}>{course.opening((id, patch) => {
      setRecord(false)
      update({ ...selectNode(view), path: id, build: false, experiment: { ...view.experiment, ...patch } })
      const tab = root.current?.querySelector<HTMLButtonElement>('[data-path-id="' + id + '"]')
      tab?.focus({ preventScroll: true })
      tab?.parentElement?.scrollIntoView({ block: 'start' })
    })}</div>}
    <div className={styles.intro}>
      <p>{course.intro}</p>
      <div className={styles.switch} role="group" aria-label="阅读版本">
        <button aria-pressed={!technical} onClick={() => chooseMode(false)}><BookOpen size={16}/>通俗版</button>
        <button aria-pressed={technical} onClick={() => chooseMode(true)}><Code2 size={16}/>技术版</button>
      </div>
    </div>
    <div data-knowledge-exclude="">
      {/* Inactive paths still need fragment targets in the static page. */}
      {paths.filter(item => item !== path).flatMap(item => item.nodes.map(n =>
        n.anchor && <span key={n.anchor} id={n.anchor} hidden/>))}
      <nav className={styles.paths} data-count={paths.length} aria-label="学习路径">
        {paths.map((item,i) => <button key={item.id} data-path-id={item.id} data-path-anchor={item.nodes[0]?.anchor}
          data-path-title={item.title} aria-pressed={path === item} onClick={() => {
          setRecord(false); update({ ...selectNode(view), path: item.id, build: false })
        }}><span>0{i + 1}</span><span>{item.title}<small>{item.summary}</small></span></button>)}
      </nav>
      <div className={styles.canvas}>
        <div className={styles.tools}>
          <span><Layers3 size={16}/>{course.label(view)}</span>
          <div className={styles.row}>
            {!expanded && course.player && <button onClick={() => {
              root.current?.querySelector('[data-flow-map]')?.scrollIntoView({ block: 'center' })
            }}>看全景图</button>}
            {technical && build && <button aria-pressed={view.build} onClick={() => {
              setRecord(false)
              update(view.build ? { build: false } : { ...selectNode(view, build[0].id), build: true, expanded: true })
            }}>{view.build ? '跟一次请求' : '从零实现'}</button>}
            <button className={styles.cat} onClick={() => {
              setRecord(false)
              update({ ...selectNode(view, node?.id ?? order[0].id), guide: !guide })
            }}>{cat}{guide ? '退出导览' : '阿橘带我走'}</button>
          </div>
        </div>
        {invalid && <span role="status">这份分享无法还原，已打开默认全景。</span>}
        {course.player && paths.map(item => <span data-lab-anchor="" key={item.id} id={'lab-' + item.id}/>)}
        {lab && !expanded && <div className={styles.context}>
          {course.title} · {lab.title}
          {lab.question && <div>{lab.question}</div>}
        </div>}
        {!expanded && course.player?.({ view, change: experiment => update({ experiment }, true),
          inspect: id => update(selectNode(view, id)) })}
        {expanded && node ? <div className={styles.workspace}>
          <div className={styles.rail}>
            <button className={styles.link} onClick={close}><ArrowLeft size={16}/>回到全景</button>
            <small>{view.build ? '从零实现 · 搭建顺序' : path.title + ' · 执行顺序'}</small>
            {order.map((n,i) => <button key={n.id} aria-pressed={n === node} onClick={() => update(selectNode(view,n.id))}>
              <span>{String(i+1).padStart(2,'0')}</span>{n.name}</button>)}
          </div>
          {panel}
        </div> : <FlowMap key={path.id} branches={course.branches?.(path)} progress={course.progress?.(view)} lanes={course.lanes(path)} cursor={course.cursor?.(view)} nodes={steps} active={node?.id}
          onPick={(id,wire) => update(selectNode(view,id,wire))}>{panel}</FlowMap>}
        <div className={styles.legend}>
          <span>{course.legend(path)}</span>
          <span>点节点看讲解 · 点连线圆点看数据 · 点层名看职责</span>
        </div>
      </div>
      <div className={styles.followUp}>
        <Link to={askPath + '?lesson=' + encodeURIComponent(course.id) + '#explore=reply'}>
          观察阿橘的真实回复 <ArrowRight size={14} aria-hidden/>
        </Link>
        <button aria-label="分享当前位置" onClick={() => {
          const url = new URL(window.location.href)
          url.hash = encodeView(view)
          setLink(url.href); void copy(url.href)
        }}><Link2 size={16}/>{state === 'copied' ? '已复制' : '分享'}</button>
      </div>
      {state === 'failed' && <a className={styles.manual} href={link}>复制链接失败，请手动复制此链接</a>}
    </div>
    {supplement && <div className={styles.experiment}>
      <button aria-expanded={record} onClick={() => setRecord(!record)}><FlaskConical size={17}/>
        {supplement.title}<ChevronDown size={16}/></button>
      <div hidden={!record}>{supplement.content}</div>
    </div>}
  </section>
}
