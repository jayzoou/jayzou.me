import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, Boxes, Code2, List, Monitor, Server, MessagesSquare, PackageOpen, RotateCcw } from 'lucide-react'
import { environments, exampleFor, journeys, neighbours, roles, stacks, techs, type Story, type Tech } from './techMap'
import { spotPath } from './scenes'
import ArticlePreview from './ArticlePreview'
import AnswerPreview, { type Change } from './AnswerPreview'
import Sheet from './Sheet'
import { edited, original, type Manuscript } from './manuscriptData'
import { replayWith, useTrial } from './useTrial'
import SiteFlow from './SiteFlow'
import FlowWire from './FlowWire'
import { canCompare, useSiteFlow } from './useSiteFlow'
import s from './Panorama.module.css'

const icons = [BookOpen, Code2, PackageOpen, MessagesSquare]
const stages = new Map<string, number>([['bm25', 1], ['qwen', 3], ['stream', 4], ['transport', 5]])
const projects = new Map([['hydrate', 'sidepages'], ['assets', 'assettally']])

const runtimeIcons = [Boxes, Monitor, Server]
type Crossing = 'html' | 'ask' | 'reply'
const routes = {
  html: ['构建时', '浏览器', '静态网页送到浏览器'],
  ask: ['浏览器', '服务端', '浏览器向服务端发送问题'],
  reply: ['服务端', '浏览器', '服务端逐段发回浏览器'],
} as const

function Runtime({ tech, stage, crossing }: {
  tech: Tech; stage?: typeof environments[number]; crossing?: Crossing
}) {
  const path = crossing && routes[crossing]
  return <div className={s.runtime} role="group" aria-label="运行环境">
    {environments.map((label, i) => {
      const active = path ? label === path[0] || label === path[1] : stage ? label === stage : roles[tech.id].at.includes(label)
      const Icon = runtimeIcons[i]
      const flow = path && i === (crossing === 'html' ? 1 : 2)
      return <Fragment key={label}>
        {i > 0 && <i className={s.rail} data-flow={flow ? crossing : undefined}
          role={flow ? 'img' : undefined} aria-label={flow ? path[2] : undefined}/>}
        <span data-active={active} aria-hidden={active ? undefined : true}>
          <Icon size={14} aria-hidden/>{label}
        </span>
      </Fragment>
    })}
  </div>
}

const jobs: Partial<Record<Tech['id'], Partial<Record<typeof environments[number], string>>>> = {
  react: { 构建时: '生成静态 HTML', 浏览器: '水合与更新页面' },
  stream: { 服务端: '发送回复事件', 浏览器: '接收回复事件' },
  transport: { 服务端: '调用模型、组织回复', 浏览器: '维护消息状态' },
}
function TechLabel({ item, environment }: { item: Tech; environment?: typeof environments[number] }) {
  const task = environment && jobs[item.id]?.[environment]
  return <><span>{item.name}{projects.has(item.id) && <em>自研</em>}</span><small>{task ?? item.job}</small></>
}

const support = [
  { name: 'parse5', job: '从 HTML 提取章节', env: '构建时', spot: 'knowledge', demo: '看章节资料' },
  { name: 'Node.js', job: '运行问答服务', env: '服务端', spot: 'direct', demo: '看本地检索' },
  { name: 'Hono', job: '接收 API 请求', env: '服务端', spot: 'qwen', demo: '看千问讲解' },
]

function Directory({ tech, close, select, byRuntime }: {
  tech?: Tech; close: () => void; select: (id: Tech['id'], environment?: typeof environments[number]) => void; byRuntime: boolean
}) {
  const { state, key, search } = useLocation()
  const [runtime, set] = useState(byRuntime)
  const groups = runtime ? environments.map(title => ({
    title, items: techs.filter(item => roles[item.id].at.includes(title)),
  })) : stacks
  return <Sheet title="全景里的技术" close={close}>
    <div className={s.sort}>
      <button aria-pressed={!runtime} onClick={() => set(false)}>按功能</button>
      <button aria-pressed={runtime} onClick={() => set(true)}>按运行环境</button>
    </div>
    <div className={s.directory}>
      {groups.map(({ title, items }, i) => {
        const Icon = runtime ? runtimeIcons[i] : icons[i]
        return <section key={title}>
          <h3><Icon size={15}/>{title}</h3>
          <div className={s.items}>
            {items.map(item => <button key={item.id} aria-pressed={tech === item}
              onClick={() => select(item.id, runtime ? environments[i] : undefined)}><TechLabel item={item} environment={runtime ? environments[i] : undefined}/></button>)}
            {support.filter(extra => extra.env === title).map(extra =>
              <Link key={extra.name} to={spotPath(extra.spot)} state={{ overview: search.slice(1) || 'map=1', insideVisit: state?.insideVisit ?? key }}>
                <span>{extra.name}<small>{extra.job}</small></span><span>{extra.demo}<ArrowUpRight size={12}/></span>
              </Link>)}
          </div>
        </section>
      })}
    </div>
  </Sheet>
}

const descriptions = { standby: '本阶段的其他技术', live: '参与这一步', current: '正在运行', stopped: '已停用', idle: '未参与' }

type Overview = { draft: Manuscript; save: (draft: Manuscript) => void; insideVisit: string; recap: boolean }

function Connections({ tech, change, children, overview }: {
  tech?: Tech; change: Change; children: ReactNode; overview?: Overview
}) {
  const flow = useSiteFlow(overview?.draft ?? original)
  const live = overview && !overview.recap
  const { key, state, search } = useLocation()
  const [list, setList] = useState<'function' | 'runtime' | null>(null)
  const map = useRef<HTMLDivElement>(null)
  const reveal = useRef(false)
  const line = useRef<SVGPathElement>(null)
  const page = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = map.current, preview = page.current, path = line.current
    const origin = el?.querySelector('button[data-tech][aria-pressed=true]')
    if (!el || !path || !preview) return
    if (reveal.current && !path.ownerSVGElement?.clientWidth) {
      const top = preview.getBoundingClientRect().top
      if (top < 48 || preview.getBoundingClientRect().bottom > window.innerHeight || (el.getBoundingClientRect().bottom > window.innerHeight && top > 90)) {
        preview.scrollIntoView({ block: 'start', behavior: 'instant' })
      }
    }
    reveal.current = false
    if (!origin) return
    function draw() {
      if (!path?.ownerSVGElement?.clientWidth || !el || !preview || !origin) return
      const a = origin.getBoundingClientRect(), b = preview.getBoundingClientRect(), box = el.getBoundingClientRect()
      const left = a.left < b.left
      const start = (left ? a.right : a.left) - box.left
      const end = (left ? b.left : b.right) - box.left
      const mid = (start + end) / 2
      const y = a.top + a.height / 2 - box.top
      const target = b.top + b.height * (a.top < b.top + b.height / 2 ? .32 : .68) - box.top
      path.setAttribute('d', 'M' + start + ' ' + y + ' C' + mid + ' ' + y + ' ' + mid + ' ' + target + ' ' + end + ' ' + target)
    }
    const observer = new ResizeObserver(draw)
    for (const node of [el, preview, origin]) observer.observe(node)
    draw()
    return () => observer.disconnect()
  }, [tech])

  const current = tech ?? (live ? undefined : stacks[0].items[0])
  function select(id: Tech['id'], environment?: typeof environments[number]) {
    if (!live || flow.lab) return openTech(id)
    setList(null)
    if (flow.comparison && canCompare(id) && !environment) return flow.compare(id)
    flow.pinpoint(id, environment)
  }
  useLayoutEffect(() => {
    const panel = page.current
    if (!panel || !live || !flow.focus || flow.comparison) return
    const current = Array.from(map.current?.querySelectorAll<HTMLButtonElement>('button[aria-current="step"]') ?? [])
      .find(el => el.getClientRects().length)
    current?.focus({ preventScroll: true })
    const rect = panel.getBoundingClientRect()
    if (rect.top < 54 || rect.bottom > innerHeight) panel.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }, [flow.focus, flow.comparison, live])

  function openTech(id: string) {
    setList(null)
    if (flow.playing && !flow.lab) flow.play()
    if (id === tech?.id) {
      page.current?.scrollIntoView({ block: 'nearest' })
      return
    }
    reveal.current = true
    change({ tech: id, recap: '', sectionId: '', offline: '', omit: '' })
  }

  const strip = <div className={s.strip} role="group" aria-label="这一步用到的技术">
    {flow.strip.map(id => {
      const item = techs.find(t => t.id === id)!
      const signal = flow.signal(id)
      return <button type="button" key={id} data-strip-tech={id} data-signal={signal} aria-label={`查看 ${item.name} · ${item.job}`}
        aria-current={signal === 'current' || (flow.bypass && flow.active === id) ? 'step' : undefined} aria-description={signal && descriptions[signal]}
        onClick={() => select(id)}><i className={s.light} aria-hidden/>{item.name}</button>
    })}
  </div>
  return <div ref={map} className={s.map} data-live={live || undefined} data-phase-name={live ? flow.phase : undefined}>
    {live ? <FlowWire key={[flow.replay, flow.cursor, flow.comparison, flow.reviewing, flow.action].join('-')} wire={flow.wire}/>
      : <svg className={s.wire} aria-hidden>{tech && <path key={tech.id} ref={line} pathLength="1"/>}</svg>}
    <div ref={page} className={s.center}>{overview
      ? <SiteFlow {...overview} flow={flow} openTech={openTech} strip={strip} covered={!!list}>{children}</SiteFlow> : children}</div>
    <div className={s.categories} role="group" aria-label="技术分组">
      {stacks.map(({ title, items }, i) => {
        const selected = items.some(item => item === current)
        return <button key={title} aria-label={title} aria-pressed={selected}
          onClick={() => { if (!tech || !selected) select(items[0].id) }}>
          {['写作', '交互', '构建', '问答'][i]}
        </button>
      })}
      {!live && <button className={s.all} aria-haspopup="dialog" aria-label={`全部 ${techs.length} 项技术`} onClick={() => setList('function')}>
        <List size={15}/>全部 {techs.length}
      </button>}
    </div>
    <div className={s.options}>
      {live && <button className={s.allMobile} aria-haspopup="dialog" onClick={() => setList('function')}>
        <List size={15}/>全部 {techs.length} 项技术
      </button>}
      <button className={s.byRuntime} onClick={() => setList('runtime')} aria-haspopup="dialog"><Boxes size={15}/>按运行环境查看</button>
      {live && !flow.lab && !flow.comparison && <button className={s.compareEntry} onClick={() =>
        flow.compare(canCompare(flow.active) ? flow.active : flow.phase === 'ask' ? 'bm25' : 'hydrate')
      }>对比实验</button>}
      {!tech && !new URLSearchParams(search).has('recap') && <Link state={{ insideVisit: state?.insideVisit ?? key }} to="?recap=1">我也想搭一个 <ArrowRight size={14}/></Link>}
    </div>
    {list && <Directory byRuntime={list === 'runtime'} tech={tech} close={() => setList(null)} select={select}/>}
    {stacks.map(({ title, items }, i) => {
      const Icon = icons[i]
      const selected = items.some(item => item === current)
      return <section key={title} data-selected={selected} data-active={!!tech && selected} className={s.stack} aria-label={title}>
        <h2><Icon size={17} aria-hidden/>{title}</h2>
        <div className={s.items}>
          {items.map(item => {
            const signal = live ? flow.signal(item.id) : undefined
            return <button key={item.id} type="button" data-tech={item.id} data-signal={signal}
              aria-current={signal === 'current' || (live && flow.bypass && flow.active === item.id) ? 'step' : undefined} aria-description={signal && descriptions[signal]} aria-pressed={item === tech} onClick={() => select(item.id, signal && flow.phase === 'publish' ? '构建时' : undefined)}>
              {signal && <i className={s.light} aria-hidden/>}
              <TechLabel item={item} environment={signal && flow.phase === 'publish' ? '构建时' : undefined}/>
            </button>
          })}
        </div>
      </section>
    })}
  </div>
}

type Props = { params: URLSearchParams; children: ReactNode; story?: Story }
export default function Panorama({ params, children, story }: Props) {
  const navigate = useNavigate()
  const root = useRef<HTMLElement>(null)
  const { key, state } = useLocation()
  const insideVisit = typeof state?.insideVisit === 'string' ? state.insideVisit : key
  const [draft, setDraft] = useTrial('manuscript', original)
  const [why, explain] = useState(false)
  const steps = story ? journeys[story] : []
  const index = Math.max(0, steps.findIndex((_, i) => String(i + 1) === params.get('step')))
  const step = steps[index]
  const last = index === steps.length - 1
  const tech = techs.find(t => t.id === (step?.id ?? params.get('tech')))
  const project = tech && projects.get(tech.id)
  const chat = story === 'answer' ? index : tech && stages.get(tech.id)
  const mine = edited(draft) && (!params.has('sectionId') || params.get('sectionId') === 'local')
  const waiting = story === 'article' && index === 4

  function change(values: Record<string, string>) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    void navigate(next.size ? '?' + next : '/inside/', {
      state: { insideVisit }, replace: true, preventScrollReset: true,
    })
  }
  function go(n: number) {
    change({ step: String(n + 1) })
  }
  useLayoutEffect(() => {
    const el = root.current
    if (!el || !story) return
    const frame = requestAnimationFrame(() => {
      const box = el.getBoundingClientRect()
      const margin = parseFloat(getComputedStyle(el).scrollMarginTop)
      if (box.top < margin - 1 || box.bottom > window.innerHeight) {
        el.scrollIntoView({ block: 'start', behavior: 'instant' })
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [story, index, key])

  if (!tech) return <Connections change={change} overview={{ draft, save: setDraft, insideVisit, recap: params.has('recap') }}>
    {children}
  </Connections>
  const spot = waiting ? 'hydrate' : story === 'answer' && index === 0 ? 'knowledge' : exampleFor(tech.id)
  const name = waiting ? '静态 HTML' : story === 'answer' && index === 0 ? '文章知识库' : story === 'answer' && index === 2 ? '上下文' : tech.name
  const [before, after] = neighbours[tech.id]
  const noQuote = story === 'answer' && last && params.has('omit')
  const fallback = story === 'answer' && last && params.has('offline')
  const localAnswer = mine && story === 'answer'
  const stage = step?.at
  const crossing = tech.id === 'stream' || !story && tech.id === 'transport' ? 'reply'
    : story === 'answer' && index === 1 ? 'ask'
    : waiting || !story && tech.id === 'react' ? 'html' : undefined
  const info = <div className={s.info} aria-live="polite">
    <div className={s.label}>
      <b>{name}</b>
      {!story && <button className={s.reason} aria-haspopup="dialog" onClick={() => explain(true)}>为什么用它</button>}
      {project && <Link className={s.project} aria-label="我的开源项目" to={'/projects/#project-' + project}>{story ? '我的开源项目' : '项目'} <ArrowUpRight size={13}/></Link>}
      <Link to={spotPath(spot)} state={{ overview: params.toString(), insideVisit }} className={s.detail}>看示例 <ArrowRight size={14}/></Link>
    </div>
    {step && <h2>{noQuote ? '没有原文，就没有出处' : localAnswer && last ? '对照自己的原稿' : fallback ? '只看本站原文' : step.label}</h2>}
    <p>{noQuote ? '回复里没有引用。回到「带资料」加上摘录，看看原文链接怎样出现。'
      : localAnswer && last ? '这里展示的是你的本地改稿。查看章节资料，核对回答引用的内容。'
      : localAnswer && index === 0 ? '发布时就已提取标题和正文。点「阿橘的资料」核对，刚才点的赞只留在浏览器。'
      : localAnswer && index === 1 ? '这里按你刚改的原稿演示匹配。切换问题，可以对比本站实际收录的章节。'
      : fallback ? '模型无法生成讲解，站内检索仍能工作。你可以直接读命中的章节。' : step?.note ?? tech.text}</p>
  </div>

  const preview = <div className={s.page} role="region" aria-label={chat === undefined ? '网页预览' : '阿橘问答预览'}>
    <div className={s.bar}>
      <Runtime key={crossing} tech={tech} stage={stage} crossing={crossing}/>
      {!story ? <button onClick={() => change({ tech: '', sectionId: '', offline: '', omit: '' })}><ArrowLeft size={13}/>全景</button>
        : <small>{chat !== undefined ? '本地演示' : waiting ? '静态' : tech.job}</small>}
    </div>
    <div className={s.visual} key={story + '-' + index + '-' + tech.id}>
      {chat === undefined ? <ArticlePreview draft={draft} save={setDraft} id={tech.id} waiting={waiting}>{children}</ArticlePreview>
        : <AnswerPreview draft={draft} mine={mine} stage={chat} params={params} change={change}/>}
    </div>
    {!story && info}
    {why && !story && <Sheet title={'为什么用 ' + name + '？'} close={() => explain(false)}>
      <div className={s.chain}>{before} <ArrowRight size={14}/><b>{name}</b><ArrowRight size={14}/>{after}</div>
      <p className={s.explained}>{roles[tech.id].why}</p>
    </Sheet>}
  </div>

  if (!story) return <Connections tech={tech} change={change}>{preview}</Connections>
  const article = story === 'article'
  return <section className={s.tour} ref={root} aria-label={article ? '一篇文章的诞生' : '阿橘如何回答'}>
    <nav className={s.steps} aria-label="演示步骤">
      {steps.map(({ title }, i) => <button key={title} aria-current={index === i ? 'step' : undefined}
        data-past={index > i} onClick={() => go(i)}><i>{i + 1}</i><span>{title}</span></button>)}
    </nav>
    {preview}
    <div className={s.lesson}>
      {info}
      <div className={s.controls}>
        {last ? <button onClick={() => void navigate('?journey=' + story, { replace: true, state: { insideVisit: replayWith(draft) } })}><RotateCcw size={15}/>重看</button>
          : <button disabled={!index} onClick={() => go(index - 1)}><ArrowLeft size={15}/>上一步</button>}
        {last ? <Link to={article ? '?journey=answer' : '?recap=1'} state={{ insideVisit }}>{article ? '接着问阿橘' : '回顾搭建步骤'}<ArrowRight size={16}/></Link>
          : <button onClick={() => go(index + 1)}>下一步 · {steps[index + 1].title}<ArrowRight size={16}/></button>}
      </div>
    </div>
  </section>
}
