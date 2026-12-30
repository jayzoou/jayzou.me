import { lazy, Suspense, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { ArrowUpRight, X } from 'lucide-react'
import { getArticle } from '../../content/catalog'
import type { ChatTrace, TurnTrace } from '../../lib/ai/chatTrace'
import { searchRule, summarizeReply, type AuditIntent } from '../../lib/ai/replyAudit'
import { phases, tools } from '../explore/toolLabels'
import type { TraceEvent } from '../../../shared/ai/trace'
import ui from './ReplyAudit.module.css'

const RankingLab = lazy(() => import('../explore/ChatLabs').then(m => ({ default: m.RankingLab })))

type Search = Extract<TraceEvent, { stage: 'search' }>
const routes = {
  experiment: '打开实验', recovery: '定位断线示例', compare: '比较两处依据',
  decision: '查证工程记录', clarify: '澄清任务', supplement: '检查是否需要补查',
}
const outcome = {
  complete: '已有足够原文', clarify: '需要澄清条件', stop: '停止查询', duplicate: '来源重复', empty: '没有符合条件的新原文',
  timeout: '超过等待上限', quota: '额度不足', cancelled: '已取消', invalid: '条件或返回值无效', unavailable: '补查未开启或服务不可用',
}
const titleMatch = ['目录字段命中', '标题命中全部词', '标题包含检索短语', '标题完全匹配']

function title(path: string) {
  if (path === '/inside/') return '本站幕后'
  const article = getArticle(path)
  return article?.status === 'published' ? article.title : '未能核对当前目录'
}

function Matches({ search }: { search: Search }) {
  const { ranking, catalog, paths } = search
  return <div className={ui.matches}>
    <p>{searchRule(search)}</p>
    {search.version && <small>知识快照 {search.version}</small>}
    {catalog?.candidates.map(c => <div key={c.path}>
      <b>{title(c.path)}</b> · {titleMatch[c.titleMatch]}{c.named && '，名称或别名匹配'}{c.exactTerms > 0 && '，命中 ' + c.exactTerms + ' 个独立英文词'}
      {c.rejected && ' · 超出目录返回上限'}
    </div>)}
    {ranking?.candidates.map((c, i) => <div key={c.path + i}>
      <b>{i + 1}. {title(c.path)}</b>{c.anchor && ' · #' + c.anchor} · {c.score} 分（标题 {c.title}、摘要 {c.description}、节标题 {c.heading}、正文 {c.body}）
      {c.rejected === 'cutoff' ? ' · 低于保留线' : c.rejected === 'limit' ? ' · 超出返回上限'
        : c.chunkId && search.passages?.some(p => p.path === c.path && p.chunkId === c.chunkId) ? ' · 已选段'
        : search.selection === 'lead' && i > 0 ? ' · 通过筛选，本次只取首项'
        : search.selection === 'pair' && i >= 2 ? ' · 比较只取前两段' : ''}
    </div>)}
    {catalog && paths.some(path => !catalog.candidates.some(c => c.path === path)) && <p>首篇与正文检索一致，补入相关章节。</p>}
  </div>
}

function Passages({ items }: { items: NonNullable<Search['passages']> }) {
  return <>{items.map(({ path, anchor, chunkId }, i) => {
    const label = title(path)
    const site = path === '/inside/' && anchor === 'bm25'
    return <div className={ui.passage} key={i}>
      {site || getArticle(path)?.status === 'published' ? <a href={site ? '/inside/?item=bm25' : path + (anchor ? '#' + anchor : '')} target="_blank" rel="noopener noreferrer">
        {label} <ArrowUpRight size={14} aria-hidden />
      </a> : label}
      <small>{anchor && '#' + anchor} {chunkId && ' · 片段 ' + chunkId}</small>
    </div>
  })}</>
}

export default function ReplyAudit({ trace: captured, recorder, intent, close }: {
  trace: TurnTrace; recorder: ChatTrace; intent: AuditIntent; close: () => void
}) {
  const current = useSyncExternalStore(recorder.subscribe, recorder.snapshot)
  const trace = current?.turn === captured.turn ? current : captured
  const [lab, setLab] = useState(false)
  const panel = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    panel.current?.focus({ preventScroll: true })
    panel.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }, [])
  const summary = summarizeReply(trace)
  const events = trace.events.map(row => row.event)
  const searches = events.filter(e => e.stage === 'search')
  const attached = events.find(e => e.stage === 'evidence')
  const model = events.filter(e => e.stage === 'model').find(e => e.passages)
  const citations = trace.outcome === 'complete' && trace.finalRender !== undefined ? trace.citations : undefined
  const single = searches.length === 1 ? searches[0] : undefined
  const matched = single?.ranking?.matched ?? single?.catalog?.matched
  const route = events.find(e => e.stage === 'route')?.task
  const task = route ? routes[route]
    : searches.some(s => s.catalog) ? '查找文章目录'
    : searches.some(s => s.selection === 'pair') ? '比较两段原文'
    : searches.some(s => s.selection === 'lead') ? '单段阅读'
    : searches.some(s => s.method === 'reference') ? '定位指定资料'
    : searches.some(s => s.ranking) ? '正文检索' : undefined
  const calls = new Map(events.flatMap(e => e.stage === 'tool' ? [[e.number, e] as const] : []))
  const first = searches.at(-1)?.passages?.[0]
  const [lead, next] = searches.at(-1)?.catalog?.candidates ?? []
  const rejected = searches.some(s => s.ranking?.candidates.some(c => c.rejected)
    || s.catalog?.candidates.some(c => c.rejected))
  return <section className={ui.audit} tabIndex={-1} ref={panel} aria-label="这次怎么答的">
    <header><span>本页第 {trace.turn} 次请求{trace.retry ? ' · 重试' : ''}</span>
      <span>{summary.state}</span>
      <button type="button" aria-label="收起说明" onClick={close}><X size={16} aria-hidden /></button>
    </header>
    <strong>{summary.mode} · 模型请求 {summary.count}</strong>
    <p>{summary.reason}{!summary.complete && '记录不完整，无法确认总次数。'}</p>
    {trace.retry && trace.outcome !== 'complete' && <p>只说明这次重试，无法据此解释此前的回复。</p>}
    {intent === 'sources' && (first ? <p>《{title(first.path)}》{lead?.path === first.path || searches.at(-1)?.ranking?.candidates[0]?.path === first.path ? '排在首位。' : '在选用的资料中。'}{lead && first.path === lead.path && next && lead.work === next.work && lead.titleMatch > next.titleMatch
      && (lead.titleMatch === 2 && next.titleMatch === 0 ? '它的标题包含检索词，下一篇只在其他目录字段命中。' : '它的标题比下一篇更符合检索词。')}</p>
      : <p>未记录可核对的选段，无法确认推荐依据。</p>)}
    {intent === 'usage' && <p>没有公开的模型名或结算数据，无法核实费用。</p>}
    {intent === 'model' && calls.size > 0 && !summary.direct && <p>记录到 {calls.size} 组工具消息，单独计数。</p>}
    {summary.complete && <dl className={ui.flow} aria-label="本轮资料去向">
      <div><dt>通过初筛</dt><dd>{matched ?? '—'}</dd></div>
      <div><dt>选用片段</dt><dd>{single?.passages?.length ?? (route === 'compare' ? attached?.count : undefined) ?? '—'}</dd></div>
      <div><dt>模型初始资料</dt><dd>{model?.passages?.length ?? (summary.models ? '—' : '未调用')}</dd></div>
      <div><dt>正文引用编号</dt><dd>{citations?.length ?? '—'}</dd></div>
    </dl>}
    <button type="button" className={ui.launch} aria-expanded={lab} onClick={() => setLab(!lab)}>
      {lab ? '收起检索实验' : '研究检索过程'}
    </button>
    {lab && <Suspense fallback={<p>正在读取公开样例…</p>}>
      <RankingLab searches={searches} privateTurn incomplete={!summary.complete} />
    </Suspense>}
    <details open={intent === 'sources'}>
      <summary>核对推荐与调用依据</summary>
      <h4>任务分流 · {task ?? '未记录具体任务'}</h4>
      {searches.map((search, i) => <div key={i}>
        <h4>{search.viaTool || search.method === 'tool' ? '工具检索' : '查找资料'}{searches.length > 1 && ' · ' + (i + 1)}</h4>
        <Matches search={search} />
        {!!search.passages?.length && <>
          <h4>{search.method === 'tool' || search.viaTool ? '工具选段' : summary.direct ? '推荐结果' : '选用的资料'}</h4>
          <Passages items={search.passages} />
        </>}
      </div>)}
      {!searches.length && <p>未收到检索记录。</p>}
      {!!searches.length && !rejected && !single?.selection && <p>没有记录其他候选被淘汰的原因。</p>}
      <h4>模型上下文</h4>
      {model?.passages ? <p>{model.passages.length
        ? '请求附带的初始资料 · ' + model.passages.map(p => title(p.path) + ' #' + p.anchor).join('、')
        : '这次请求没有附带初始文章片段。'}</p>
        : <p>{summary.complete && !summary.models ? '没有发起模型请求。' : '未记录传给模型的具体片段。'}</p>}
      {attached && <><h4>站点附加出处 · {attached.count} 条</h4>
        {!searches.length && attached.passages && <Passages items={attached.passages} />}
      </>}
      <h4>回答引用</h4>
      <p>{citations === undefined ? '未观测到完整的最终渲染，无法核对引用。'
        : citations.length ? '正文可点击的引用 ' + citations.map(n => '【' + n + '】').join('、')
        : '正文没有可点击的编号引用。'}</p>
      {citations?.map(n => {
        const ref = attached?.passages?.[n - 1]
        return ref && <small key={n}>【{n}】{title(ref.path)} #{ref.anchor} </small>
      })}
      <p>结论是否受支持仍需对照原文。搜到、附上出处或显示编号都不能单独证明结论。</p>
      <h4>请求与卡片</h4>
      {trace.events.map(({ at, event }, i) => {
        const ms = '+' + Math.round(at) + ' ms'
        if (event.stage === 'supplement') return <div key={i}>
          {ms} · 核对{event.target} · {outcome[event.reason]} · 余下 {event.remainingReads} 次查询、{event.remainingMs} ms
        </div>
        if (event.stage === 'model') return <div key={i}>{ms} · 发起模型请求{event.sources !== undefined && '，上下文含 ' + event.sources + ' 条来源'}</div>
        if (event.stage === 'tool' && calls.get(event.number) === event) return <div key={i}>
          {ms} · {tools[event.name][0]} #{event.number} · {phases[event.phase]}
        </div>
      })}
      <p>{calls.size > 0 && '卡片也会通过工具消息展示，不能据此判断模型调用次数。'}发起请求不代表服务商成功返回或已计费。</p>
    </details>
    <footer>— 表示未记录或需分次查看。本地读取本轮记录，未新增模型请求。</footer>
  </section>
}
