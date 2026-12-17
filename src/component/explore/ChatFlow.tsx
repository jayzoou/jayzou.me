import { readingTopics, site } from '../../../shared/explore/site'
import { streamLimit, streamParts as sample, type SharedChat, type Shared } from '../../lib/explore/share'
import ShareLink from './ShareLink'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { getArticle } from '../../content/catalog'
import { getSkillDestination, getSkillSelection } from '../../content/skills'
import type { homeChat, TurnTrace } from '../../lib/ai/chatTrace'
import { tools, phases } from './toolLabels'
import { AgentLab, RankingLab, type Search } from './ChatLabs'
import type { ToolEvent } from '../../lib/ai/toolTrace'
import styles from './Explore.module.css'

type Home = ReturnType<typeof homeChat.snapshot>
type View = '观察' | '回放' | '实验' | '源码'
const labels = {
  complete: '已完成', stopped: '已停止', interrupted: '回复中断', limited: '请求受限', timeout: '请求超时',
  unavailable: '服务不可用', offline: '网络离线', request: '请求失败',
}
const methods = { search: '知识库检索', list: '文章列表', reference: '沿用上轮来源', tool: '工具查询' }
const time = (ms?: number) => ms === undefined ? '—' : Math.round(ms) + ' ms'

type Drill = { search?: Search; call?: ToolEvent }
function events(trace: TurnTrace) {
  const list: { at: number; title: string; detail: string; drill?: Drill }[] = []
  function add(at: number | undefined, title: string, detail: string, drill?: Drill) {
    if (at !== undefined) list.push({ at, title, detail, drill })
  }
  add(0, trace.retry ? '重试提问' : '提交问题', trace.input + ' 个文本单位 · 仅记录长度')
  add(trace.sent, '组装请求', trace.history + ' 条消息（含本轮） · POST /api/chat')
  add(trace.headers, '收到响应头', '浏览器开始读取 SSE 事件流')
  let calls = 0
  let route = ''
  let results = 0
  const seen = new Set<number>()
  for (const { event, at } of trace.events) {
    if (event.stage === 'route') {
      route = event.mode
      if (route === 'direct') add(at, '站内直达', '读取公开资料，未调用模型')
      else add(at, '实时模型', '进入模型回答流程')
    }
    if (event.stage === 'search') {
      const purpose = event.viaTool || event.method === 'tool' ? '工具取数' : route === 'live' ? '模型上下文' : '本站回答'
      add(at, methods[event.method], purpose + ' · ' + event.paths.length + ' 个来源' +
        (event.method === 'reference' ? '' : ' · 服务端用时 ' + time(event.duration)), { search: event })
    }
    if (event.stage === 'model') {
      add(at, '模型请求 · 第 ' + ++calls + ' 次', results ? '已收到 ' + results + ' 个工具结果，继续生成' : 'AI SDK 开始调用模型服务')
      results = 0
    }
    if (event.stage === 'tool') {
      const [label, field, card] = tools[event.name]
      const first = !seen.has(event.number)
      seen.add(event.number)
      const origin = route === 'direct' ? '站内直达' : route ? '模型调用' : '工具事件'
      const detail = event.phase === 'result'
        ? (event.simulated ? '模拟结果' : '站内数据') + ' · ' + card + (event.articles === undefined ? '' : ' ' + event.articles + ' 篇')
        : event.name + ' · ' + field
      if (event.phase === 'result') results++
      add(at, '工具 #' + event.number + ' · ' + label + ' · ' + phases[event.phase],
        origin + (event.step ? ' · 第 ' + event.step + ' 步' : '') + ' · ' + detail, first ? { call: event } : undefined)
    }
  }
  add(trace.first, '首个文本片段', '收到第一条非空 text-delta')
  add(trace.firstRender, '首次提交到页面', 'React 已提交回复内容')
  if (trace.last !== trace.first) add(trace.last, '最近文本片段', '累计 ' + trace.chunks + ' 段')
  add(trace.streamEnd, '收到结束事件', 'SSE · finish')
  if (trace.outcome && trace.outcome !== 'complete') add(trace.end, labels[trace.outcome],
    trace.outcome === 'stopped' ? '浏览器已停止接收，无法确认上游停止时间。' : '此次请求未正常完成。')
  add(trace.finalRender, '最终渲染', 'React 已提交最终回复' + (trace.tools ? ' · 工具结果 ' + trace.tools + ' 个' : ''))
  return list.sort((a, b) => a.at - b.at)
}

function Timeline({ trace, replay }: { trace: TurnTrace; replay: boolean }) {
  const list = useRef<HTMLOListElement>(null)
  const rows = events(trace)
  const [cursor, setCursor] = useState(1)
  const [playing, play] = useState(false)
  const visible = replay ? rows.slice(0, cursor) : rows
  const next = rows[cursor]
  const prior = rows[cursor - 1]
  useEffect(() => {
    if (!playing || !next || !prior) return
    const timer = setTimeout(() => setCursor(n => n + 1), Math.min(1200, Math.max(350, next.at - prior.at)))
    return () => clearTimeout(timer)
  }, [playing, next, prior])
  const route = trace.events.find(row => row.event.stage === 'route')?.event
  const jumps: [string, string[], string][] = [
    ['输入', ['提交问题', '重试提问'], String(trace.history) + ' 条'],
    ['检索', Object.values(methods), String(trace.events.filter(s => s.event.stage === 'search').length) + ' 次'],
    ['模型', ['模型请求'], String(trace.events.filter(s => s.event.stage === 'model').length) + ' 次'],
    ['工具', ['工具 #'], new Set(trace.events.flatMap(({ event }) => event.stage === 'tool' ? [event.number] : [])).size + ' 次'],
    ['传输', ['首个文本片段', '收到结束事件'], trace.chunks + ' 段'],
    ['渲染', ['最终渲染', '首次提交到页面'], trace.finalRender !== undefined ? '完成' : '首次'],
  ]
  const delta = trace.ticks
  const span = Math.max(1, delta[delta.length - 1] - delta[0])
  return <>
    <div className={styles.row}>
      <strong>{replay ? '本轮回放' : '本页第 ' + trace.turn + ' 次请求'}</strong>
      <small>{route?.stage === 'route' && (route.mode === 'direct' ? '站内直达 · ' : '实时模型 · ')}{trace.outcome ? labels[trace.outcome] : '进行中'}</small>
    </div>
    {replay ? <>
      <p>逐步回看实测事件，间隔已压缩。不会重新发送问题。</p>
      <div className={styles.row}>
        <button type="button" onClick={() => {
          if (!next) { setCursor(1); play(true) } else play(!playing)
        }}>{!next ? '重新播放' : playing ? '暂停回放' : '播放记录'}</button>
        <input type="range" aria-label="回放进度" min={1} max={rows.length} value={cursor}
          onChange={e => { play(false); setCursor(e.target.valueAsNumber) }} />
        <small>{cursor} / {rows.length}</small>
      </div>
      <div className={styles.snapshot}>{prior?.title} · {time(prior?.at)}</div>
    </> : <section className={styles.metrics} aria-label="流式统计">
      <div><small>首段等待</small><strong>{time(trace.first)}</strong></div>
      <div><small>文本片段</small><strong>{trace.chunks} 段</strong></div>
      <div><small>最终提交</small><strong>{time(trace.finalRender)}</strong></div>
      {!!delta.length && <div className={styles.pulses} aria-hidden="true">
        {delta.map((tick, index) => <i key={index} style={{ left: (tick - delta[0]) / span * 99 + '%' }} />)}
      </div>}
      <small>{trace.chars} 个文本单位 · 最近 {delta.length} 段到达节奏</small>
    </section>}
    {!replay && <div role="group" className={styles.jumps} aria-label="跳到处理阶段">
      {jumps.map(([name, titles, metric]) => {
        const index = titles.map(title => rows.findIndex(row => row.title.startsWith(title))).find(i => i >= 0) ?? -1
        const skipped = index < 0 && !!trace.outcome && (name === '模型' || name === '检索' || name === '工具') && !!route && trace.outcome === 'complete'
        return <button type="button" key={name} disabled={index < 0} onClick={() => {
          const item = list.current?.children[index]
          if (item instanceof HTMLElement) { item.focus({ preventScroll: true }); item.scrollIntoView({ block: 'center' }) }
        }}>{name}<small>{index >= 0 ? metric : skipped ? '跳过' : '—'}</small></button>
      })}
    </div>}
    <ol ref={list} className={styles.timeline} aria-label="本轮事件">
      {visible.map((row, index) => <li key={row.title + row.at + index} tabIndex={-1}>
        <div className={styles.row}><strong>{row.title}</strong><small>+{time(row.at)}</small></div>
        <small>{row.detail}</small>
        {row.drill?.search?.paths.map(path => {
          const article = getArticle(path)
          return article?.status === 'published' ? <span key={path}>{article.title}</span> : null
        })}
        {row.drill?.search?.ranking && <details className={styles.drill}>
          <summary>拆解 RAG 检索</summary><RankingLab search={row.drill.search} />
        </details>}
        {row.drill?.search?.method === 'reference' && <small>{row.drill.search.ranking ? '在所选文章内重新检索章节。' : '按上轮来源定位，未重新排名。'}</small>}
        {row.drill?.search?.method === 'list' && <small>按知识库顺序取前三篇，未计算相关分。</small>}
        {row.drill?.call && <details className={styles.drill}>
          <summary>推演 Agent 工具调用</summary><AgentLab call={row.drill.call} />
        </details>}
      </li>)}
    </ol>
    {trace.outcome && !route && <p>这次响应没有服务端观测事件，无法判断检索与模型调用。</p>}
    {trace.outcome && route && !trace.events.some(row => row.event.stage === 'search') &&
      <p>本轮没有收到文章检索记录。</p>}
    <small>时间从提交问题算起，服务端事件以浏览器收到的时刻为准。文本按 UTF-16 长度统计，片段数不能换算为 token。渲染记录来自 React 提交。</small>
  </>
}

type InitialLab = SharedChat['kind']
function Labs({ seed, initial }: { seed?: SharedChat; initial?: InitialLab }) {
  const [lab, select] = useState((seed?.kind ?? initial) === 'rag' ? 'RAG 检索' : (seed?.kind ?? initial) === 'agent' ? 'Agent 工具' : '流式传输')
  return <>
    <div className={styles.suggestions}>{['流式传输', 'RAG 检索', 'Agent 工具'].map(item =>
      <button type="button" key={item} aria-pressed={item === lab} onClick={() => select(item)}>{item}</button>)}</div>
    {lab === '流式传输' ? <Simulator seed={seed?.kind === 'stream' ? seed : undefined} /> :
      lab === 'RAG 检索' ? <RankingLab seed={seed?.kind === 'rag' ? seed : undefined} /> :
        <AgentLab seed={seed?.kind === 'agent' ? seed : undefined} />}
  </>
}

function Simulator({ seed }: { seed?: Shared<'stream'> }) {
  const [ending, setEnding] = useState<Shared<'stream'>['ending']>(seed?.ending ?? '正常完成')
  const [display, setDisplay] = useState<Shared<'stream'>['display']>(seed?.display ?? '逐段')
  const [count, setCount] = useState(seed?.count ?? 0)
  const [playing, play] = useState(false)
  const limit = streamLimit(ending)
  const done = count === limit
  useEffect(() => {
    if (!playing || done) return
    const timer = setTimeout(() => setCount(n => n + 1), 360)
    return () => clearTimeout(timer)
  }, [playing, count, done])
  const text = sample.slice(0, count).join('')
  const output = display === '逐段' ? text : display === '按句' ? text.slice(0, text.lastIndexOf('。') + 1)
    : done && ending === '正常完成' ? text : ''
  return <>
    <h2>收到就显示，还是攒完再显示？</h2>
    <p>本地模拟 · 使用固定示例，不改变首页对话或发送请求。</p>
    <div className={styles.suggestions}>{(['正常完成', '主动停止', '意外断流'] as const).map(label =>
      <button type="button" key={label} aria-pressed={ending === label} onClick={() => {
        play(false); setCount(0); setEnding(label)
      }}>{label}</button>)}</div>
    <div className={styles.readout}>
      <small>接收缓冲区 · {count} 段</small>
      <p>{text || '等待数据…'}</p>
      <div className={styles.suggestions}>{(['逐段', '按句', '整段'] as const).map(label =>
        <button type="button" key={label} aria-pressed={display === label} onClick={() => setDisplay(label)}>{label}</button>)}</div>
      <small>页面已显示</small>
      <p>{output || '等待提交…'}</p>
    </div>
    <div className={styles.row}>
      <button type="button" onClick={() => {
        if (done) { setCount(0); play(true) } else play(!playing)
      }}>{done ? '重新模拟' : playing ? '暂停' : '播放模拟'}</button>
      <button type="button" disabled={done} onClick={() => { play(false); setCount(count + 1) }}>下一段 →</button>
    </div>
    <ShareLink data={{ kind: 'stream', ending, display, count }} />
    {done && <div className={styles.snapshot} role="status">{ending} · {ending === '正常完成' ? '收到了 finish，可以提交完整回答。' :
      ending === '主动停止' ? '用户取消接收，不再等待后面的片段。' : '连接已关闭，但缺少 finish。已有文字也可能不完整。'}</div>}
  </>
}

const files = {
  '对话记录': { file: 'src/lib/ai/chatTrace.ts', load: () => import('../../lib/ai/chatTrace.ts?raw') },
  '章节检索': { file: 'server/src/retrieval.ts', load: () => import('../../../server/src/retrieval.ts?raw') },
  '检索规则': { file: 'shared/ai/ranking.ts', load: () => import('../../../shared/ai/ranking.ts?raw') },
  '工具事件': { file: 'src/lib/ai/toolTrace.ts', load: () => import('../../lib/ai/toolTrace.ts?raw') },
}
function Source() {
  const [current, select] = useState(files['对话记录'])
  return <>
    <div className={styles.suggestions}>{Object.entries(files).map(([label, item]) =>
      <button type="button" key={label} aria-pressed={item === current} onClick={() => select(item)}>{label}</button>)}</div>
    <Snippet key={current.file} current={current} />
  </>
}

function Snippet({ current }: { current: typeof files[keyof typeof files] }) {
  const [source, setSource] = useState('正在加载…')
  useEffect(() => {
    let active = true
    void current.load().then(result => {
      if (active) setSource(result.default)
    }, () => { if (active) setSource('加载失败，请重新打开。') })
    return () => { active = false }
  }, [current])
  return <><small>{current.file}</small><pre tabIndex={0}><code>{source}</code></pre></>
}

function Reading() {
  return <>
    <h3>继续拆解</h3>
    {readingTopics(['stream', ...site.stream.related]).map(id => {
      const topic = getSkillSelection(id).topic
      const article = topic && getSkillDestination(topic)
      return article && <Link className={styles.article} key={id} to={article.path}>{article.label} →</Link>
    })}
  </>
}

function Current({ home, replay, onFocus }: { onFocus: () => void; home: NonNullable<Home>; replay: boolean }) {
  const trace = useSyncExternalStore(home.trace.subscribe, home.trace.snapshot)
  if (!trace) return <>
    <h2>从一句提问开始</h2>
    <p>试试「有哪些关于闭包的文章？」观察站内直达。改问「讲讲闭包，推荐相关文章」可以观察模型讲解，可能消耗生成额度。</p>
    <button className={styles.primary} type="button" onClick={() => {
      onFocus()
      const input = home.form.querySelector('textarea')
      input?.scrollIntoView({ block: 'center' })
      input?.focus({ preventScroll: true })
    }}>去首页输入框 →</button>
    <p>仅保留当前页面最近一轮的统计，不保存问答正文。刷新或离开首页后清空。</p>
  </>
  if (replay && !trace.outcome) return <p>本轮仍在进行中，结束后可回放。首页可随时停止回复。</p>
  return <Timeline key={trace.turn} trace={trace} replay={replay} />
}

export default function ChatFlow({ home, onFocus, seed, lab }: { lab?: InitialLab; seed?: SharedChat; home: Home; onFocus: () => void }) {
  const [view, select] = useState<View>(seed || lab ? '实验' : '观察')
  return <>
    <div className={styles.tabs} role="group" aria-label="对话拆解视图">
      {(['观察', '回放', '实验', '源码'] as const).map(tab =>
        <button type="button" key={tab} aria-pressed={tab === view} onClick={() => select(tab)}>{tab}</button>)}
    </div>
    <div className={styles.content} key={view}>
      {view === '实验' ? <Labs seed={seed} initial={lab} /> : view === '源码' ? <Source /> : home
        ? <Current onFocus={onFocus} home={home} replay={view === '回放'} />
        : <><h2>观察一次首页对话</h2><p>打开首页发送消息，或切换到「实验」在本地模拟流式回复。</p>
          <Link to="/">前往首页 →</Link></>}
      <Reading />
    </div>
  </>
}
