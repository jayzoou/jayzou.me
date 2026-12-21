import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight, BookOpen, ChevronRight, FileCode2, Heart, Pause, Play, RotateCcw, Shuffle } from 'lucide-react'
import type { Evidence } from './useEvidence'
import { hitRanges } from './rankExamples'
import { htmlFor, streamParts, type Manuscript } from './manuscriptData'
import type { Comparison } from './useSiteFlow'
import Sheet from './Sheet'
import s from './ComparisonLab.module.css'

const examples = [
  ['hydrate', 'SidePages', '静态预渲染', '对照 HTML', '构建时 → 浏览器'],
  ['bm25', 'BM25', '检索原文', '查看依据', '服务端 · 检索'],
  ['stream', 'SSE', '流式输出', '查看数据', '服务端 → 浏览器'],
] as const

type Props = {
  id: Comparison
  draft: Manuscript
  evidence: Evidence
  blocked: boolean
  select: (id: Comparison) => void
  openTech: (id: Comparison) => void
  close: () => void
}

export default function ComparisonLab({ id, draft, evidence, blocked, select, openTech, close }: Props) {
  const [details, show] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const [, name, title, inspect, runtime] = examples.find(item => item[0] === id)!
  const Experiment = { hydrate: Prerender, bm25: Retrieval, stream: Delivery }[id]
  useLayoutEffect(() => {
    const el = panel.current
    if (!el) return
    el.querySelector<HTMLButtonElement>('button[aria-pressed=true]')?.focus({ preventScroll: true })
    const bounds = el.getBoundingClientRect()
    if (bounds.bottom > window.innerHeight - 10 || bounds.top < 56) {
      const top = window.innerWidth < 800 ? 60 : Math.max(60, window.innerHeight - bounds.height - 16)
      window.scrollBy({ top: bounds.top - top, behavior: 'instant' })
    }
  }, [id])
  return <div ref={panel} className={s.panel} role="region" aria-label={name + ' 对比实验'}
    onKeyDown={event => {
      if (event.key === 'Escape' && !details && !blocked) close()
    }}>
    <div className={s.switches} role="group" aria-label="切换对比实验">
      <button onClick={close} aria-label="返回技术全景"><ArrowLeft size={17}/></button>
      {examples.map(([key, label]) => <button key={key} aria-pressed={key === id}
        onClick={() => select(key)}>{label}</button>)}
    </div>
    <div className={s.label} data-port="comparison"><b>{title}</b><span>{runtime}<small>本地模拟</small></span></div>
    <Experiment draft={draft} evidence={evidence} paused={blocked || details} details={details} close={() => show(false)}/>
    <div className={s.links}>
      <button aria-haspopup="dialog" onClick={() => show(true)}><FileCode2 size={14}/>{inspect}</button>
      <button onClick={() => openTech(id)}>体验 {name} <ArrowUpRight size={14}/></button>
    </div>
  </div>
}

type ExperimentProps = { draft: Manuscript; evidence: Evidence; paused: boolean; details: boolean; close: () => void }

function Split({ source, children, pulse, delivery }: { source: string; children: ReactNode; pulse: number; delivery?: boolean }) {
  return <>
    <p className={s.source}>{source}</p>
    <svg className={s.split} data-receiving={delivery ? pulse === total ? 'both' : pulse ? 'first' : 'none' : 'both'} key={pulse} viewBox="0 0 400 28" preserveAspectRatio="none" aria-hidden>
      {['M200 0 Q200 10 190 10 H110 Q100 10 100 20 V28','M200 0 Q200 10 210 10 H290 Q300 10 300 20 V28'].map(d =>
        <g key={d}><path d={d}/><path d={d} pathLength="1"/></g>)}
    </svg>
    <div className={s.pair}>{children}</div>
  </>
}

function Lane({ label, children, result }: { label: string; children: ReactNode; result: ReactNode }) {
  return <section aria-label={label} className={s.lane}>
    <h3>{label}</h3>
    <div className={s.body}>{children}</div>
    <div className={s.result}>{result}</div>
  </section>
}

function Prerender({ draft, details, close }: ExperimentProps) {
  const [stage, setStage] = useState(0)
  const [counts, update] = useState([0, 0])
  const [tried, warn] = useState(false)
  const ready = stage === 1
  const labels = ['SidePages', '纯客户端']
  return <>
    <Split source={'同一份原稿 · ' + draft.title} pulse={stage}>
      {labels.map((label, i) => {
        const visible = i === 0 || ready
        return <Lane key={label} label={label} result={visible ?
          <button className={s.like} aria-label={label + ' 点赞 ' + (ready ? counts[i] : 0)} onClick={() => {
            if (!ready) return warn(true)
            update(old => old.map((n, j) => i === j ? n + 1 : n))
          }}><Heart size={15} fill={ready && counts[i] ? 'currentColor' : 'none'}/>点赞 {ready ? counts[i] : 0}</button>
          : stage === 2 ? '无法渲染' : '等待 JS'}>
          {visible ? <p>{draft.body}</p> : <div className={s.shell}>空页面</div>}
        </Lane>
      })}
    </Split>
    <div className={s.actions} role="group" aria-label="浏览器脚本状态">
      {['JS 运行前', 'JS 就绪', '禁用 JS'].map((text, i) =>
        <button key={text} aria-pressed={stage === i} onClick={() => { setStage(i); warn(false) }}>{text}</button>)}
    </div>
    <p className={s.note} role="status">{tried ? '数字没变。按钮已经写进 HTML，等 JS 接管后再点一次。'
      : ready ? '左边由 React 接管已有网页（Hydration），右边才生成正文。两边都能点赞。'
      : stage === 2 ? '禁用脚本后，左边仍能读正文。右边只有空的挂载点。'
      : '网页刚到，左边已经能读。点一下赞，再切到「JS 就绪」。'}</p>
    {details && <Sheet title="浏览器收到的 HTML" close={close}>
      <div className={s.data}>
        <h3>SidePages · 发布时写入正文</h3><pre>{htmlFor(draft)}</pre>
        <h3>纯客户端 · 由脚本填入正文</h3><pre>{'<div id="root"></div>'}</pre>
        <p>这里只展示初始正文区域。两边都需要 JavaScript 才能响应点赞。</p>
      </div>
    </Sheet>}
  </>
}

const generic = [
  '两个按钮可能共用了同一份状态，需要看具体代码。',
  '可以让两个按钮各自保存状态。具体写法需要看原文。',
  '可能是更新了错误的目标，需要看点击逻辑。',
]

function highlight(text: string, hits: Set<string>) {
  const parts: ReactNode[] = []
  let cursor = 0
  for (const { start, end } of hitRanges(text, hits)) {
    parts.push(text.slice(cursor, start), <mark key={start}>{text.slice(start, end)}</mark>)
    cursor = end
  }
  return [...parts, text.slice(cursor)]
}

function RankedChapter({ chapter, matches, score }: Evidence['ranking'][number]) {
  const { heading, quote } = chapter
  // A matching excerpt can give a chapter a score even when its title has no hits.
  const bodyHits = matches.size && !hitRanges(heading, matches).length ? hitRanges(quote, matches) : []
  return <li>
    <span>{highlight(heading, matches)}
      {bodyHits.length > 0 && <small>摘录中有{bodyHits.map(({ start, end }) =>
        <mark key={start}>{quote.slice(start, end)}</mark>)}</small>}
    </span>
    <b>{score.toFixed(2)}</b>
  </li>
}

function Retrieval({ draft, evidence, details, close }: ExperimentProps) {
  const { index, model, mine, query, ranking, item, next, setModel, source } = evidence
  const unknown = mine ? '没有拿到你的原稿，无法确认里面写了什么。' : generic[index]
  return <>
    <Split source={query} pulse={index}>
      <Lane label="检索原文" result={<><BookOpen size={13}/>{source}</>}>
        <p>{model ? item.hint : '“' + item.quote + '”'}</p>
      </Lane>
      <Lane label="跳过检索" result="无本站依据">
        <p>{model ? unknown : '没有检索原文，也没有调用模型。'}</p>
      </Lane>
    </Split>
    <div className={s.actions}>
      <button onClick={next}><Shuffle size={14}/>换个问题</button>
      <button aria-pressed={model} onClick={() => setModel(!model)}>{model ? '关掉千问' : '恢复千问'}</button>
    </div>
    <p className={s.note} role="status">{model ? '两边都用千问，只有左边带了原文。点「查看依据」核对。'
      : '千问已关闭。BM25 仍能找到原文，只是不再生成讲解。'}</p>
    {details && <Sheet title="检索依据" close={close}>
      <div className={s.data}>
        <p>{mine ? query : highlight(query, ranking[0].matches)}</p>
        {!mine && <>
          <h3>按相关度排列的三个章节</h3>
          <ol className={s.ranks}>
            {ranking.map(result => <RankedChapter key={result.chapter.section} {...result}/>)}
          </ol>
          <small>BM25 按相邻的两个汉字匹配标题和摘录。问题里高亮的是排名第一的章节命中的字。</small>
        </>}
        <h3>检索原文 · {item.heading}</h3>
        <blockquote>{mine ? item.quote : highlight(item.quote, ranking[0].matches)}</blockquote>
        {mine ? <small>来自本次演示的原稿 · v{draft.revision + 1}</small>
          : <Link to={'/posts/js_core/?mode=read#heading-' + ranking[0].chapter.section}>读原文 <ArrowUpRight size={14}/></Link>}
        <h3>跳过检索 · 只有问题</h3>
        <p>{model ? '模型可以给出通用解释，无法核对本站的具体写法。' : '两边都没有调用模型。'}</p>
        <p>回答是本地示例，不会调用真实模型。</p>
      </div>
    </Sheet>}
  </>
}

const interval = 800
const total = 4
function Delivery({ evidence, paused, details, close }: ExperimentProps) {
  const [tick, seek] = useState(0)
  const [playing, play] = useState(false)
  const { query, model, item } = evidence
  const answer = model ? item.hint : evidence.excerpt
  const chunks = streamParts(answer)
  const parts = chunks.length >= total ? chunks : Array.from(answer)
  const sent = parts.slice(0, Math.ceil(tick * parts.length / total))
  const done = tick === total
  useEffect(() => {
    if (!playing || paused || done) return
    const id = window.setTimeout(() => {
      seek(tick + 1)
      if (tick + 1 === total) play(false)
    }, interval)
    return () => window.clearTimeout(id)
  }, [tick, playing, done, paused])
  function toggle() {
    if (done) seek(0)
    play(!playing)
  }
  const waiting = tick || playing ? '等待完整回答…' : '等待发送'
  const seconds = (i: number) => (interval * i / 1000).toFixed(1) + ' s'
  return <>
    <Split source={query} pulse={tick} delivery>
      <Lane label="SSE 逐段返回" result={tick ? '首段 ' + seconds(1) : '逐段发送'}>
        <p className={s.reserved} data-size={answer}><span>{tick ? sent.join('') : playing ? '等待第一段…' : waiting}{tick > 0 && !done && <i className={s.caret}/>}</span></p>
      </Lane>
      <Lane label="一次性返回" result={done ? '首段 ' + seconds(total) : '整段发送'}>
        <p>{done ? answer : waiting}</p>
      </Lane>
    </Split>
    <div className={s.playback}>
      <button onClick={toggle}>{playing ? <Pause size={14}/> : done ? <RotateCcw size={14}/> : <Play size={14}/>}
        {playing ? '暂停' : done ? '重播' : tick ? '继续' : '发出问题'}</button>
      <input aria-label="模拟回复进度" type="range" min={0} max={total} value={tick} aria-valuetext={seconds(tick)}
        onChange={event => { play(false); seek(Number(event.target.value)) }}/>
      <button aria-label="下一段" disabled={done} onClick={() => { play(false); seek(tick + 1) }}><ChevronRight size={18}/></button>
    </div>
    <p className={s.note} role="status"><b>{seconds(tick)}</b> {done ? '内容和总时长相同。用 SSE 能更早开始读。'
      : tick ? '左边已收到部分文字，右边还在等待。'
      : model ? '发出同一问题，或拖动进度条比较两边的回复。' : '千问已关闭。用刚才检索到的原文比较两种传输方式。'}</p>
    {details && <Sheet title="浏览器收到的数据" close={close}>
      <div className={s.data}>
        <p>服务端 → 浏览器 · {seconds(tick)} / {seconds(total)}</p>
        <h3>SSE · 收到 {sent.length} 条增量</h3>
        <pre>{sent.map(delta => 'data: ' + JSON.stringify({ type: 'text-delta', delta })).join('\n\n') || '尚未收到文字'}</pre>
        <h3>一次性返回</h3>
        <pre>{done ? JSON.stringify({ text: answer }) : '尚未收到文字'}</pre>
        <p>两路共用一份回答和同一条模拟时间轴，时长仅作示意。</p>
      </div>
    </Sheet>}
  </>
}
