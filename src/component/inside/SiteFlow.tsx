import { useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, FileCode2, GitCompareArrows, Heart, Pause, Play, Power, RotateCcw } from 'lucide-react'
import { ExploreActive } from '../../lib/explore/entry'
import CatFace from '../CatFace'
import { spotPath } from './scenes'
import Sheet from './Sheet'
import { RecordSheet } from './Manuscript'
import { edited, type Manuscript } from './manuscriptData'
import { useTrial } from './useTrial'
import FlowDiagram, { type Packet } from './FlowDiagram'
import { canCompare, comparisons, sequence, type SiteRun } from './useSiteFlow'
import PacketSheet from './PacketSheet'
import ComparisonLab from './ComparisonLab'
import CapabilityLab, { Switches } from './CapabilityLab'
import s from './SiteFlow.module.css'
import sheet from './Sheet.module.css'

const phases = [
  ['publish', '发布文章', '发布时生成网页，parse5 另存章节。点 SidePages 对比首屏。'],
  ['read', '打开博客', '浏览器先显示正文，React 接好按钮。阅读无需问答服务。'],
  ['ask', '问阿橘', '提问才请求远端。点 BM25 对比检索，点 SSE 看回复。'],
] as const
const destinations = {
  publish: ['?journey=article', '跟着文章走一遍'],
  read: ['?journey=article&step=5', '看网页怎样动起来'],
  ask: ['?journey=answer', '看阿橘怎样回答'],
}

export function Fork({ draft }: { draft: Manuscript }) {
  const [details, show] = useState<'record' | 'likes' | null>(null)
  const [likes] = useTrial('likes', [0, 0])
  return <><div className={s.fork}>
    <div className={s.source}><FileCode2 size={17}/><div>{draft.title}</div></div>
    <svg className={s.split} viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden>
      <path d="M200 0 V1 Q200 11 190 11 H86 Q76 11 76 21 V40"/>
      <path d="M200 0 V1 Q200 11 210 11 H314 Q324 11 324 21 V40"/>
    </svg>
    <button className={s.reader} onClick={() => show('likes')} aria-haspopup="dialog">
      <div className={s.browser}>{likes.map((count, i) => <span key={i} role="img" aria-label={`${i ? '芝麻' : '阿橘'} ${count} 赞`}>
        <svg viewBox="0 0 64 64" width="20" height="20" aria-hidden><CatFace hovered={!!count}/></svg>
        <Heart size={12} fill={count ? 'currentColor' : 'none'}/>{count}
      </span>)}</div>
      <b>问点赞数<ArrowUpRight size={14}/></b>
    </button>
    <button className={s.service} onClick={() => show('record')} aria-haspopup="dialog" aria-label="查看阿橘的资料">
      <div className={s.library}>标题与正文<i/><i/></div>
      <b>阿橘的资料<ArrowUpRight size={14}/></b>
    </button>
    <div className={s.extraction} aria-hidden="true">
      <small>发布时 · parse5 提取章节</small>
      <strong>{draft.title}</strong><span>{draft.body}</span><del>点赞按钮</del>
    </div>
  </div>
    {details === 'record' && <RecordSheet draft={draft} close={() => show(null)}/>}
    {details === 'likes' && <Sheet title="我刚才点了几个赞？" close={() => show(null)}>
      <div className={s.boundary}>
        <small>你的浏览器</small><p>阿橘 ♥ {likes[0]} · 芝麻 ♥ {likes[1]}</p>
        <small>发给阿橘的内容 · 本地模拟</small><p>“我刚才点了几个赞？”</p>
        <small>阿橘的回答</small>
        <p>我能查到《{draft.title}》里的文字。你刚才在浏览器里点的赞没有随问题发过来，我不知道具体数字。</p>
        <button className={sheet.tool} onClick={() => show('record')}>对照章节资料 <ArrowRight size={15}/></button>
      </div>
    </Sheet>}
  </>
}

const route = [
  ['components', '先写一篇文章', '把 React 组件嵌进 MDX，用 Shiki 高亮代码。'],
  ['hydrate', '发布静态站', '用 Vite 构建，SidePages 输出网页，AssetTally 优化加载。'],
  ['knowledge', '准备问答资料', '从 HTML 提取章节，连同 Node.js 和 Hono 服务一起发布。'],
  ['stream', '让读者提问', 'BM25 找原文，千问生成讲解，AI SDK 处理 SSE 回复。'],
]

type TimelineProps = {
  flow: SiteRun; draft: Manuscript; save: (draft: Manuscript) => void; insideVisit: string
  openTech: (id: string) => void; strip: ReactNode; covered: boolean; likes: number[]; like: () => void
}

function Timeline({ flow, draft, save, insideVisit, strip, openTech, covered, likes, like }: TimelineProps) {
  const [hidden, setHidden] = useState(false)
  const [packet, inspect] = useState<Packet>()
  const exploring = useContext(ExploreActive)
  const panel = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const focus = useRef(false)
  const { phase, frame, cursor, playing, replay, lab, start, play, reviewing, before } = flow
  const draftShown = reviewing && before ? before.draft : draft
  const likesShown = reviewing && before ? before.likes : likes
  const steps = sequence.filter(item => item.phase === phase)
  const position = frame ? steps.indexOf(frame) : -1
  const [url, label] = destinations[phase]
  const { active, caption, recommended, completed } = flow
  const testLabel = { build: '暂停新构建', js: '关掉 JS 试试', api: '关掉服务试试', model: '关掉千问试试' }[recommended]
  const demo = active === 'highlight' ? '试试关闭高亮' : active === 'assets' ? '试试关闭预加载' : '体验 ' + caption?.name

  useEffect(() => {
    const onVisibility = () => setHidden(document.hidden)
    onVisibility()
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])
  function toggle() {
    focus.current = true
    flow.toggleLab(draft.title)
  }
  useLayoutEffect(() => {
    const box = panel.current
    if (!focus.current || !box) return
    focus.current = false
    const target = lab ? box.querySelector<HTMLButtonElement>('button[data-suggested],button[aria-pressed=true]') : trigger.current
    target?.focus({ preventScroll: true })
    const rect = box.getBoundingClientRect()
    const space = window.innerHeight - 14
    if (rect.top < 54 || rect.bottom > space) {
      const top = rect.top < 54 ? 62 : Math.max(62, space - rect.height)
      window.scrollBy({ top: rect.top - top, behavior: 'instant' })
    }
  }, [lab])

  // Mobile keyboards can shrink the visual viewport without resizing the page.
  useEffect(() => {
    const viewport = window.visualViewport
    const box = panel.current
    if (!lab || !viewport || !box) return
    let adjusted = false
    const fit = () => {
      const field = box.querySelector('input:focus')
      const bottom = viewport.offsetTop + viewport.height - 12
      const top = viewport.offsetTop + 60
      const rect = box.getBoundingClientRect()
      if (adjusted && rect.height <= bottom - top) {
        adjusted = false
        if (rect.top < top) window.scrollBy({ top: rect.top - top, behavior: 'instant' })
      } else if (field) {
        adjusted = true
        const overflow = field.getBoundingClientRect().bottom - bottom
        if (overflow > 0) window.scrollBy({ top: overflow, behavior: 'instant' })
      }
    }
    viewport.addEventListener('resize', fit)
    return () => viewport.removeEventListener('resize', fit)
  }, [lab])

  const compareButton = useRef<HTMLButtonElement>(null)
  const returning = useRef(false)
  useLayoutEffect(() => {
    if (!flow.comparison && returning.current) {
      returning.current = false
      compareButton.current?.focus({ preventScroll: true })
    }
  }, [flow.comparison])

  if (flow.comparison) return <ComparisonLab id={flow.comparison} draft={draft} evidence={flow.evidence} blocked={hidden || exploring || covered}
    select={flow.compare} openTech={openTech} close={() => {
      returning.current = true
      flow.leaveComparison()
    }}/>

  const obscured = hidden || exploring || covered || !!packet
  const paused = (!!frame && !playing) || obscured
  return <div ref={panel} className={s.timeline} data-paused={paused}
    data-preview={flow.manual && !obscured || undefined}
    onKeyDown={e => {
      if (e.key === 'Escape' && lab && !packet && !e.nativeEvent.isComposing) toggle()
    }}>
    <div className={s.controls}>
      {lab ? <Switches flow={flow} draft={draft} likes={likes}/> : <div className={s.phases} role="group" aria-label="博客的三个时刻">
        {phases.map(([id, text], i) => <button key={id} aria-pressed={phase === id} onClick={() => start(id)}>
          <small aria-hidden>0{i + 1}</small>{text}
          {phase === id && frame && <span className={s.ticks} aria-hidden>
            {steps.map((step, i) => <i key={step.id} data-complete={i <= position}/>)}
          </span>}
        </button>)}
        <button aria-label={playing ? '暂停全景演示' : completed ? '从头重播全景演示' : '播放全景演示'} onClick={play}>
          {playing ? <Pause size={14}/> : completed ? <RotateCcw size={14}/> : <Play size={14}/>}
          <span>{playing ? '暂停' : completed ? '重播' : frame ? '继续' : '播放'}</span>
        </button>
      </div>}
      {frame && <i key={replay + '-' + cursor} aria-hidden className={s.clock} data-fast={lab} onAnimationEnd={flow.advance}/>}
    </div>
    <FlowDiagram draft={draftShown} likes={likesShown} flow={flow} inspect={inspect}/>
    {strip}
    {lab ? <CapabilityLab flow={flow} draft={draftShown} save={save} likes={likesShown} like={like} close={toggle}/> : <>
      <div className={s.narration}>
        {frame && <button aria-label="上一个环节" onClick={() => flow.step(-1)}><ChevronLeft size={17}/></button>}
        <p role="status" className={s.caption}>
          {caption ? <span><strong>{caption.name}</strong> {caption.text}</span>
            : completed ? <span><strong>全程回顾</strong> 发布时生成两份资料，阅读取网页，提问查章节。</span>
          : flow.bypass ? <span>千问已关闭。BM25 找到{flow.evidence.source}，SSE 逐段传回摘录。</span>
          : <span>{phases.find(([id]) => phase === id)?.[2]}</span>}
        </p>
        <button aria-label={completed ? '回到发布文章' : !frame ? '逐步查看' : cursor === sequence.length - 1 ? '结束分步查看' : '下一个环节'}
          onClick={() => completed ? flow.start('publish') : flow.step(1)}><ChevronRight size={17}/></button>
      </div>
      <footer>
        {completed ? <Link state={{ insideVisit }} to="?recap=1">回顾搭建步骤 <ArrowRight size={16}/></Link>
          : canCompare(active) ? <button ref={compareButton} className={s.demo} onClick={() => flow.compare(active)}>
            <GitCompareArrows size={16} aria-hidden/>{comparisons[active]}</button>
          : active && active !== 'parse' ? <button className={s.demo} onClick={() => openTech(active)}>{demo} <ArrowUpRight size={14}/></button>
          : active === 'parse' ? <button className={s.demo} onClick={() => inspect('json')}>查看章节资料 <ArrowUpRight size={14}/></button>
          : <Link state={{ insideVisit }} to={url}>{label} <ArrowRight size={16}/></Link>}
        <button ref={trigger} onClick={flow.bypass ? flow.restoreModel : toggle}>{flow.bypass
          ? <><RotateCcw size={15}/>恢复千问</> : <><Power size={15}/>{frame ? testLabel : '关掉试试'}</>}</button>
      </footer>
    </>}
    {packet && <PacketSheet packet={packet} draft={draftShown} flow={flow} close={() => inspect(undefined)}/>}
  </div>
}

export default function SiteFlow({ recap, children, draft, insideVisit, ...timeline }: {
  recap: boolean; children: ReactNode
} & Omit<TimelineProps, 'likes' | 'like'>) {
  const [likes, setLikes] = useTrial('likes', [0, 0])
  return <div role="region" aria-label="博客运行全景">
    <div className={s.flow}>
      {recap ? <>
        <header><h2>我也想搭一个</h2><Link to="/inside/" state={{ insideVisit }}><ArrowLeft size={15}/>看全景</Link></header>
        {edited(draft) && <p className={s.summary}>回顾《{draft.title}》从写作到问答的过程</p>}
        <div className={s.recap}><FlowDiagram draft={draft} likes={likes}/></div>
        <ol>{route.map(([spot, label, note], i) => <li key={spot}>
          <Link to={spotPath(spot)} state={{ overview: 'recap=1', insideVisit }}>
            <span>0{i + 1}</span><div><b>{label}</b><p>{note}</p></div><ArrowRight size={16}/></Link>
        </li>)}</ol>
      </> : <Timeline {...timeline} draft={draft} insideVisit={insideVisit} likes={likes}
        like={() => setLikes([likes[0] + 1, likes[1]])}/>}
      <div className={s.print}>{children}</div>
    </div>
  </div>
}
