import { useState } from 'react'
import { ArrowUpRight, ChevronRight, Code2, Files, Monitor, Play, Sparkles, Waves } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { getArticle } from '../../content/catalog'
import type { TextSample, TurnTrace } from '../../lib/ai/chatTrace'
import { phases, reasons, tools } from './toolLabels'
import ui from './ReplyJourney.module.css'

const steps = [
  { id: 'rag', icon: Files, label: '找资料', file: '章节检索', path: '/posts/ai/rag-knowledge-base', anchor: 'rag-retrieve', lesson: 'RAG · 查找片段',
    topic: 'RAG', question: '在 RAG 的图书馆例子里，问周日几点关门，为什么会答成周六的时间？' },
  { id: 'agent', icon: Sparkles, label: '生成', file: '工具事件', path: '/posts/ai/agent-loop-guardrails-mcp', anchor: 'heading-2', lesson: 'Agent · 选择下一步',
    topic: 'Agent', question: 'Agent 扫过 55 条，只返回 50 条，初稿里的 54 是怎么来的？' },
  { id: 'streaming', icon: Waves, label: '传输', file: '接收事件', path: '/posts/ai/llm-sse-streaming-chat', anchor: 'heading-2', lesson: 'SSE · 拼出事件',
    topic: 'SSE', question: 'SSE 断流时，怎么处理只收到一半的回复？' },
  { id: 'sdk', icon: Monitor, label: '呈现', file: '显示正文', path: '/posts/ai/llm-sse-to-ai-sdk', anchor: 'heading-3', lesson: 'AI SDK · 渲染消息',
    topic: 'AI SDK', question: '用了 AI SDK，面试教练怎么确认这条回复存好了？' },
] as const
type Step = typeof steps[number]
export type ReplySource = Step['file'] | '站内直达' | '观测字段' | '站内回退'

function useReplyStep() {
  const { hash, search } = useLocation()
  if (hash !== '#explore=reply') return
  const lesson = new URLSearchParams(search).get('lesson')
  return steps.find(step => step.id === lesson)
}

export function BackToPrompts({ onClick }: { onClick: () => void }) {
  const step = useReplyStep()
  return <button type="button" onClick={onClick}>{step ? '回到 ' + step.topic + ' 提问' : '换我来问'} →</button>
}

export function ReplyPrompts({ suggest }: { suggest: (question: string) => void }) {
  const step = useReplyStep()
  const topic = step ? ' ' + step.topic + ' ' : '闭包'
  return <>
    <h2>{step ? step.lesson : '从一句提问开始'}</h2>
    <p>{step ? '选一句，确认发送后查看「' + step.label + '」这一步。' : '选一句填入提问框，点发送。看看阿橘查了什么，文字又是怎样出现在气泡里的。'}</p>
    {[
      ['站内直达 · 无需模型', '有哪些关于' + topic + '的文章？'],
      ['模型讲解 · 可能消耗额度', step?.question ?? '讲讲闭包，推荐相关文章'],
    ].map(([hint, question]) => <button key={question} className={ui.pick} type="button" onClick={() => suggest(question)}>
      <span><small>{hint}</small>{question}</span><ArrowUpRight size={17} aria-hidden/>
    </button>)}
  </>
}

function LessonLink({ step }: { step: Step }) {
  const article = getArticle(step.path)
  if (article?.status !== 'published') return null
  return <a href={article.path + '/#' + step.anchor} title={article.title + '（新标签页）'} target="_blank" rel="noopener noreferrer">
    {step.lesson} <ArrowUpRight aria-hidden size={15}/>
  </a>
}

export function ReplyLessons() {
  return <nav aria-label="AI 应用开发" className={ui.lessons}>
    <h3>去全景图里动手试试</h3>
    <small>新标签页打开，保留眼前的对话。</small>
    {steps.map(step => <LessonLink key={step.id} step={step}/>)}
  </nav>
}

function excerpt(value: string, length: number) {
  const start = length <= 96 ? 0 : Math.max(0, length - 80)
  return (start ? '…' : '') + value.slice(start, length).replace(/^([\uDC00-\uDFFF])|[\uD800-\uDBFF]$/g, '')
}

// The text comes from the existing React message, never from stored stream payloads.
// At an earlier replay boundary the bubble must not reveal the next delta.
export function TextRace({ sample, total, text, waiting }: {
  sample?: TextSample; total: number; text?: string; waiting?: string
}) {
  const { chars = 0, chunks = 0, updates = 0, rendered = 0 } = sample ?? {}
  const visible = text && text.length >= rendered && rendered ? excerpt(text, rendered) : ''
  const pending = text && text.length >= chars && chars > rendered ? excerpt(text.slice(rendered, chars), chars - rendered) : ''
  return <div className={ui.race} role="group" aria-label="接收与呈现">
    <div>收到 <i><b style={{ width: 100 * chars / Math.max(1, total) + '%' }}/></i><span>{chunks} 段</span></div>
    <div>更新 <i><b style={{ width: 100 * rendered / Math.max(1, total) + '%' }}/></i><span>{updates} 次</span></div>
    <blockquote aria-label="已呈现的回复原文">{visible || (rendered ? '已提交 ' + rendered + ' 个文本单位' :
      chars ? '文字已收到，等待正文更新…' : waiting ?? '等待第一段文字…')}</blockquote>
    {waiting !== undefined && <p className={ui.pending}>{pending ? '已收到，尚未显示 · ' + pending :
      rendered ? '收到的文字都已显示' : '气泡还没有更新'}</p>}
  </div>
}

export function ReplyJourney({ trace, text, onReplay, source }: {
  trace: TurnTrace; text?: string; onReplay: () => void; source: (file: ReplySource) => void
}) {
  const initialStep = useReplyStep()
  const [chosen, choose] = useState<Step | undefined>(initialStep)
  const models = trace.events.flatMap(({ event }) => event.stage === 'model' ? [event] : [])
  const model = models.length
  const first = models[0]
  const route = trace.events.find(({ event }) => event.stage === 'route')?.event
  const direct = route?.stage === 'route' && route.mode === 'direct'
  const fallback = trace.events.find(({ event }) => event.stage === 'fallback')?.event
  const local = fallback?.stage === 'fallback'
  const evidence = trace.events.some(({ event }) => event.stage === 'evidence')
  const searches = trace.events.flatMap(({ event }) => event.stage === 'search' ? [event] : [])
  const paths = [...new Set(searches.flatMap(e => e.paths))]
  const search = searches.at(-1)
  const calls = new Map(trace.events.flatMap(({ event }) => event.stage === 'tool' ? [[event.number, event] as const] : []))
  const last = trace.events.at(-1)?.event
  const current = trace.firstRender !== undefined ? steps[3] : trace.chunks || trace.streamEnd || trace.outcome ? steps[2]
    : last?.stage === 'search' || !last ? steps[0] : steps[1]
  const step = chosen ?? current
  const seen = [!!search, !!(route || local || calls.size || model), !!trace.reads, trace.firstRender !== undefined]
  const outcome = trace.outcome
  const failed = outcome && outcome !== 'complete'
  const stats = [search ? paths.length + ' 篇' : '—', local ? '回退' : direct ? '直达' : model ? model + ' 次' : '—',
    trace.chunks + ' 段', trace.updates + ' 次']
  const file = step.id === 'agent' ? direct ? '站内直达' : local ? '站内回退' : calls.size && !evidence ? '工具事件' : '观测字段' : step.file
  return <section className={ui.journey} aria-label="拆开这条回复">
    <div className={ui.rail} role="group" aria-label="回复的四个环节">
      {steps.map((item, i) => <button key={item.id} type="button" aria-label={item.label} data-visited={seen[i]}
        aria-current={item === step ? 'step' : undefined} onClick={() => choose(item)}>
        <span><item.icon size={17} aria-hidden/></span>{item.label}<small>{stats[i]}</small>
      </button>)}
    </div>
    <div className={ui.card}>
      {step.id === 'rag' && <>
        <strong>{search ? paths.length ? '这次找到了哪些文章？' : '这次没有匹配的文章' :
          outcome ? '没有收到检索记录' : '问题已经发出'}</strong>
        {search && <p>{search.method === 'list' ? '按站内顺序取文章。' : search.method === 'reference' && !search.ranking
          ? '沿用已选来源，无需重新排名。' : search.ranking ?
            '最近一次按' + (search.ranking.algorithm ? '章节相关性' : '关键词') + '排序，从 ' + search.ranking.scanned + ' 篇中选出 ' + search.paths.length + ' 篇。'
            : '本轮记录了 ' + searches.length + ' 次查找。'}</p>}
        {paths.slice(0, 3).map(path => {
          const article = getArticle(path)
          return article?.status === 'published' && <div key={path} className={ui.tag}><Files size={14} aria-hidden/>{article.title}</div>
        })}
        <p>{!search ? '本次请求带上了 ' + trace.history + ' 条提问。有些问题无需查文章。' :
          direct || local ? '站点可以直接把查到的资料交给你。' : '本站按文字匹配。去 RAG 教程对比用向量查找的做法。'}</p>
      </>}
      {step.id === 'agent' && <>
        <strong>{local ? '这次切换到了站内资料' : direct ? '这次由站点直接回答' : model ? '发起了 ' + model + ' 次模型请求'
          : route ? '进入模型流程' : '还没有模型请求记录'}</strong>
        {first?.questions !== undefined && first.sources !== undefined && <div className={ui.tag}>
          首次调用 · {first.questions} 条提问 + {first.sources} 条站内来源
        </div>}
        <p>{local ? reasons[fallback.reason] + '。切换前记录到 ' + model + ' 次模型请求。' :
          direct ? '这类问题有明确答案。站点直接组织文字和卡片，跳过了模型。' :
          model > 1 ? '一次提问可以调用多次模型。看下面的记录，找找两次调用之间发生了什么。' :
          model ? '服务端把问题和可用资料交给模型。只能看到调用事件，无法观察模型内部推理。' :
          outcome ? '仅凭返回的文字，无法判断是否使用了模型。' : '等待服务端报告这次走哪条路。'}</p>
        {[...calls.values()].map(call => <div className={ui.tag} key={call.number}>
          {tools[call.name][0]} · {phases[call.phase]}
        </div>)}
        {!!calls.size && (evidence || direct || local) && <p>站点也会用工具消息展示卡片。收到卡片本身不能证明模型调用过工具。</p>}
      </>}
      {step.id === 'streaming' && <>
        <strong>{trace.sse ? '一条 SSE 连接，分批读数据' : trace.headers ? '检查响应格式' : failed ? '没有收到成功响应' : '等待响应头'}</strong>
        <div className={ui.pipe}>
          <span>{trace.reads} 块<small>{trace.bytes.toLocaleString()} B</small></span><ChevronRight size={17} aria-hidden/>
          <span>{trace.chunks} 段<small>text-delta</small></span><ChevronRight size={17} aria-hidden/>
          <span>{trace.streamEnd ? '已收到' : failed ? '缺少' : '等待'}<small>finish</small></span>
        </div>
        <p>{failed && !trace.streamEnd ? '没有收到结束事件，不能确认回答完整。回放只走到这次请求停下的位置。'
          : '浏览器按块读取，SDK 把数据拼成事件。只数带新文字的事件，所以两边的数可以不同。'}</p>
      </>}
      {step.id === 'sdk' && <>
        <strong>{trace.updates ? trace.chunks + ' 段文字，正文更新了 ' + trace.updates + ' 次'
          : trace.tools && !trace.chunks ? '卡片也能单独显示' : failed ? '本轮未观察到正文更新' : '等待正文出现'}</strong>
        {trace.chunks > 0 && <TextRace sample={trace.samples.at(-1)} total={trace.chars} text={text}/>}
        <p>{trace.updates && trace.updates < trace.chunks && trace.rendered === trace.chars
          ? '几段文字可以一起显示。拖动回放，看看收到和显示之间差了多少。'
          : trace.chunks === 1 ? '这次正文一次到齐。流式连接也可能只送来一段文字。'
            : '文字交给 React 后，气泡才更新。卡片和样式变化单独处理。'}</p>
      </>}
      <div className={ui.foot}>
        <LessonLink step={step}/>
        <button type="button" onClick={() => source(file)}><Code2 size={15} aria-hidden/>看这步源码</button>
      </div>
    </div>
    <div className={ui.actions}>
      {chosen && !outcome ? <button type="button" onClick={() => choose(undefined)}>跟随实时进度</button> :
        <button type="button" onClick={() => choose(steps[(steps.indexOf(step) + 1) % steps.length])}>
          {step === steps[3] ? '从头看' : '下一环节'} <ChevronRight size={14} aria-hidden/>
        </button>}
      {outcome ? <button type="button" onClick={onReplay}><Play size={14} aria-hidden/>放慢这条回复</button> :
        <small>正在接收 · 可随时停止</small>}
    </div>
  </section>
}
