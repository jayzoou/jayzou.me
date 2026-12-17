import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeft, ArrowRight, BookOpen, Braces, CheckCheck, ChevronDown, ChevronRight, Code2, Database, FileSearch,
  FlaskConical, Layers3, Link2, Maximize2, MessageCircle, Monitor, Network, Server, Sparkles, Waypoints, X,
} from 'lucide-react'
import { paths, ragNodes, revision, buildOrder, type RagNode } from '../../../../../shared/ai/rag'
import { question, payload, replay } from '../../../../../shared/ai/ragLab'
import { initialView, encodeView, decodeView, selectNode, type View } from '../../../../lib/ragView'
import { useClipboardFeedback } from '../../../../lib/useClipboardFeedback'
import FlowMap, { type Lane } from '../../../panorama/FlowMap'
import CodeReader from '../../../panorama/CodeReader'
import CatFace from '../../../CatFace'
import Lab, { RankingLab, EvidenceLab } from './Experiment'
import { GuideHint } from './NodeDemo'
import { useRagSession, type TutorThread } from '../../../../lib/ai/ragSession'
import styles from './Rag.module.css'

const Tutor = lazy(() => import('./Tutor'))
const code = import.meta.glob<[string, string][][]>('/pages/posts/ai/rag/**/*.txt', { query: '?lesson', import: 'default' })
const lanes: Lane[] = [
  { id: 'client', title: '前端', subtitle: 'React', color: '#8ec7ff', icon: <Monitor/> },
  { id: 'service', title: '后端', subtitle: 'Next.js', color: '#83dbbd', icon: <Server/> },
  { id: 'encoder', title: '向量模型', subtitle: 'Ollama · bge-m3', color: '#bca9fa', icon: <Waypoints/> },
  { id: 'database', title: '数据库', subtitle: 'PostgreSQL', color: '#efc57c', icon: <Database/>, group: 'chunks' },
  { id: 'vector', title: '向量库', subtitle: 'pgvector · 同库', color: '#efc57c', icon: <Network/>, group: 'chunks' },
  { id: 'llm', title: '生成模型', subtitle: 'LLM', color: '#ffa990', icon: <Sparkles/>, empty: '入库无需生成回答' },
]
const checks: Lane[] = [
  { id: 'script', title: '评测脚本', subtitle: 'Node.js', color: '#83dbbd', icon: <Braces/> },
  { id: 'records', title: '评测数据', subtitle: '本地记录', color: '#efc57c', icon: <FileSearch/> },
  { id: 'human', title: '人工复核', subtitle: '逐句判断', color: '#8ec7ff', icon: <CheckCheck/> },
]

const shell = 'jay.rag.depth'
const build = buildOrder.flatMap(id => ragNodes.filter(n => n.id === id))
const name = (n: RagNode, tech: boolean) => tech ? n.name : n.label
const cat = <svg viewBox="0 0 64 64" width="24" height="24" aria-hidden="true"><CatFace/></svg>

type Update = (patch: Partial<View>, replace?: boolean) => void
function NodePanel({ node, view, update, order, close, session, resumeLine, chat, setChat }: {
  session: TutorThread; resumeLine?: number
  node: RagNode; view: View; update: Update; order: RagNode[]; close: () => void
  chat: boolean; setChat: (open: boolean) => void
}) {
  const { technical, expanded, experiment, step, guide, wire } = view
  const index = order.indexOf(node)
  const prev = order[index - 1]
  const next = order[index + 1]
  const section = node.steps[step]
  const lane = [...lanes, ...checks].find(l => l.id === node.lane)
  const [file, setFile] = useState(() => !!resumeLine && (resumeLine < section.start || resumeLine > section.end))
  const [line, setLine] = useState(resumeLine)
  const revealChat = useRef(false)
  const [counter, setCounter] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const chatBox = useRef<HTMLDivElement>(null)
  const choose = (i: number) => {
    setFile(false); setLine(undefined)
    update({ step: i })
  }
  useEffect(() => {
    const el = panel.current
    if (!el) return
    const host = el.closest('[data-course]')
    if (expanded || (host && host.clientWidth < 760)) el.scrollIntoView({ block: 'start' })
  }, [expanded])
  useEffect(() => {
    if (chat && revealChat.current) chatBox.current?.scrollIntoView({ block: 'nearest' })
    revealChat.current = false
  }, [chat, line])
  const showCode = () => update({ expanded: true, technical: true, wire: false })
  const [a,b] = node.focus
  return <div className={styles.panel} ref={panel} data-detail="" data-expanded={expanded} role="region" aria-label="节点讲解">
    <div className={styles.between} data-header="">
      <span className={styles.tag} style={{ color: lane?.color }}>{lane?.title} / {lane?.subtitle}</span>
      <button className={styles.icon} onClick={close} aria-label={expanded ? '返回节点' : '关闭讲解'}>
        {expanded ? <><ArrowLeft size={15}/> 返回节点</> : <X size={18}/>}
      </button>
    </div>
    <div className={styles.panelTitle}>{name(node, technical)}
      <small>{index + 1} / {order.length}</small>
    </div>
    {guide && <div className={styles.guide}>{cat}<span><GuideHint id={node.id} value={experiment}/></span></div>}
    <p>{technical ? node.technical : node.plain}</p>
    {expanded && <><div className={styles.steps} aria-label="实现步骤">
      {node.steps.map((item, i) => <button key={item.label} aria-pressed={i === step} onClick={() => choose(i)}>{i+1} · {item.label}</button>)}
    </div><p>{section.why}</p></>}
    {technical && <div className={styles.source}>
      {expanded && <div className={styles.between}><small>kb-qa · {revision} 点行号可提问</small>
        <button onClick={() => { setFile(!file); setLine(undefined) }}>{file ? '回到关键行' : '完整文件'} <Code2 size={14}/></button></div>}
      <CodeReader key={section.file} load={code['/pages/posts/ai/rag/' + section.file + '.txt']}
        file={section.file} full={file} compact={!expanded}
        from={expanded || step !== node.initial ? section.start : a} to={expanded || step !== node.initial ? section.end : b}
        selected={line} onSelect={expanded ? n => {
          revealChat.current = true
          setLine(line === n ? undefined : n)
          setChat(true)
        } : undefined}/>
    </div>}
    {node.payload && <div className={styles.data}>
      <button aria-expanded={wire} onClick={() => update({ wire: !wire }, true)}>
        <ChevronRight size={14}/> 查看传递数据 · {node.payload}
      </button>
      {wire && <><small>教学样本 · 字段示意</small><pre>{payload(node.payload, experiment)}</pre></>}
    </div>}
    <Lab node={node} step={step} technical={technical} value={experiment} change={experiment => update({ experiment }, true)}/>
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
        <Tutor node={node} technical={technical}
          {...session} line={line} step={step} experiment={experiment}/>
      </Suspense>}
    </div>
  </div>
}

export default function RagPanorama() {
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
  const { resumeHash, generation, thread, mode, remember, setLocal } = useRagSession()
  const hash = location.hash || resumeHash || ''
  const view = useMemo(() => (ready ? decodeView(hash) : undefined)
    ?? { ...initialView, technical: preferCode }, [hash, ready, preferCode])
  const { technical, expanded, experiment, guide } = view
  const path = paths.find(p => p.id === view.path) ?? paths[1]
  const node = path.nodes.find(n => n.id === view.node)
  const [chat, setChat] = useState<boolean>()
  const last = thread?.records.at(-1)?.turn
  const resumeLine = expanded && hash === resumeHash && node && last?.node === node.id
    && last.location.startsWith(node.steps[view.step].file + '#')
    ? Number(last.location.split('#')[1]) || undefined : undefined
  const order = view.build && technical ? build : path.nodes
  const verify = path.id === 'verify'
  const update: Update = useCallback((patch, replace = false) => {
    const value = { ...view, ...patch }
    setInvalid(false)
    void navigate({ pathname: location.pathname, search: location.search, hash: encodeView(value) },
      { replace, state: location.state, preventScrollReset: true })
  }, [view, navigate, location])
  useEffect(() => {
    try { setPreferCode(localStorage.getItem(shell) === 'code') } catch { /* storage is optional */ }
    setReady(true)
  }, [])
  useEffect(() => {
    setInvalid(location.hash.startsWith('#rag=') && !decodeView(location.hash))
    if (!location.hash.startsWith('#heading-')) return
    const target = document.getElementById(location.hash.slice(1))
    const details = target?.closest('details')
    if (!details) return
    details.open = true
    const frame = requestAnimationFrame(() => target?.scrollIntoView())
    return () => cancelAnimationFrame(frame)
  }, [location.hash])
  const chooseMode = (value: boolean) => {
    try { localStorage.setItem(shell, value ? 'code' : 'plain') } catch { /* storage is optional */ }
    setPreferCode(value)
    update({ technical: value, expanded: value && expanded })
  }
  const close = useCallback(() => {
    // React Router writes the hash before its transition commits. A rapid Escape
    // following “返回节点” must dismiss the node, not repeat the previous step.
    const current = decodeView(window.location.hash) ?? view
    restoreFocus.current = current.node
    update(current.expanded ? { ...current, expanded: false } : selectNode(current))
  }, [view, update])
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
  const labels = ['图书馆指南.md', question, replay(experiment).answer]
  const panel = node && <NodePanel key={node.id + generation} node={node} view={view} update={update} order={order}
    close={close} resumeLine={resumeLine} chat={chat ?? !!resumeHash} setChat={setChat}
    session={{ thread, mode, remember: value => remember(value, encodeView(view)),
      setLocal: value => setLocal(value, encodeView(view)) }}/>
  const steps = path.nodes.map(n => ({
    ...n, caption: name(n, technical), detail: technical ? n.steps[n.initial].file.split('/').pop()! : n.name, connection: n.payload,
  }))
  return <section ref={root} className={styles.course} data-course="" aria-label="RAG 全景教程">
    <div className={styles.intro}>
      <p>RAG 让 AI <strong>先查资料，再根据查到的内容回答问题。</strong></p>
      <div className={styles.switch} aria-label="阅读版本">
        <button aria-pressed={!technical} onClick={() => chooseMode(false)}><BookOpen size={16}/>通俗版</button>
        <button aria-pressed={technical} onClick={() => chooseMode(true)}><Code2 size={16}/>技术版</button>
      </div>
    </div>
    <div data-knowledge-exclude="">
      <nav className={styles.paths} aria-label="学习路径">
        {paths.map((item,i) => <button key={item.id} aria-pressed={path === item} onClick={() => {
          setRecord(false); update({ ...selectNode(view), path: item.id, build: false })
        }}><span>0{i + 1}</span><span>{item.title}<small>{item.summary}</small></span></button>)}
      </nav>
      <div className={styles.canvas}>
        <div className={styles.tools}>
          <span><Layers3 size={16}/>{labels[paths.indexOf(path)]}</span>
          <div className={styles.row}>
            {technical && <button aria-pressed={view.build} onClick={() => {
              setRecord(false)
              update(view.build ? { build: false } : { ...selectNode(view, build[0].id), build: true, expanded: true })
            }}>{view.build ? '跟一次请求' : '从零实现'}</button>}
            <button className={styles.cat} onClick={() => {
              setRecord(false)
              update({ ...selectNode(view, node?.id ?? order[0].id), guide: !guide })
            }}>{cat}{guide ? '退出导览' : '阿橘带我走'}</button>
            <button aria-label="分享当前位置" onClick={() => {
              const url = new URL(window.location.href)
              url.hash = encodeView(view)
              setLink(url.href); void copy(url.href)
            }}><Link2 size={16}/>{state === 'copied' ? '已复制' : '分享'}</button>
          </div>
        </div>
        {state === 'failed' && <a className={styles.manual} href={link}>复制链接失败，请手动复制此链接</a>}
        {invalid && <span role="status">这份分享无法还原，已打开默认全景。</span>}
        {expanded && node ? <div className={styles.workspace}>
          <div className={styles.rail}>
            <button className={styles.link} onClick={close}><ArrowLeft size={16}/>回到全景</button>
            <small>{view.build ? '从零实现 · 搭建顺序' : path.title + ' · 执行顺序'}</small>
            {order.map((n,i) => <button key={n.id} aria-pressed={n === node} onClick={() => update(selectNode(view,n.id))}>
              <span>{String(i+1).padStart(2,'0')}</span>{n.name}</button>)}
          </div>
          {panel}
        </div> : <FlowMap key={path.id} lanes={verify ? checks : lanes} nodes={steps} active={node?.id}
          onPick={(id,wire) => update(selectNode(view,id,wire))}>{panel}</FlowMap>}
        <div className={styles.legend}>
          <span>{verify ? '回看评测记录，无需重跑模型' : 'PostgreSQL 与 pgvector 共用 chunks 表 · 同一' + (path.id === 'answer' ? '条 SQL' : '次写入')}</span>
          <span>点节点看讲解 · 点连线圆点看数据 · 点层名看职责</span>
        </div>
      </div>
      {path.id !== 'ingest' && <div className={styles.experiment}>
        <button aria-expanded={record} onClick={() => setRecord(!record)}><FlaskConical size={17}/>
          {verify ? '真实评测 · 证据齐了，为什么还扣分？' : '增强实验 · 混合检索、融合与重排'}<ChevronDown size={16}/></button>
        {record && (verify ? <EvidenceLab/> : <RankingLab/>)}
      </div>}
    </div>
  </section>
}
