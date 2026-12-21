import { useTrial } from './useTrial'
import { Link } from 'react-router-dom'
import { BookOpen, ChevronDown, FileText } from 'lucide-react'
import { getArticle } from '../../content/catalog'
import { publicQuestion, publicReply, publicText } from '../../lib/ai/publicReply'
import Scene, { type ExampleProps } from './Scene'
import { pin } from './scenes'
import s from './Guide.module.css'
import x from './Examples.module.css'

const [received, painted] = publicReply.samples
const search = publicReply.events.find(e => e.event.stage === 'search')?.event
const article = search?.stage === 'search' ? getArticle(search.paths[0]) : undefined
const timeline = [
  { at: publicReply.events[0].at, label: '站内直达' },
  { at: received.at, label: '文字抵达' },
  { at: publicReply.events.find(e => e.event.stage === 'tool' && e.event.phase === 'result')?.at, label: '推荐已返回' },
  { at: painted.at, label: '气泡更新' },
]

export default function Trace(props: ExampleProps) {
  const { topic, choose } = props
  const [step, move] = useTrial('trace', 3)
  const [expanded, expand] = useTrial('details', false)
  function jump(to: number, id: string) {
    choose(id)
    move(to)
    if (to < 2) expand(false)
  }
  return <Scene {...props} hint="拖动时间线，或点回复里的不同位置" controls={
    <button className={s.action} type="button" onClick={() => jump(step === 3 ? 0 : step + 1, 'replay')}>
      {step === 3 ? '从头回看' : '下一刻 · ' + timeline[step + 1].label}
    </button>}>
    <div className={s.mast}><strong>问阿橘</strong><span>公开实录 · 未调用模型</span></div>
    <div className={x.body}>
      <button className={x.bubble} {...pin('direct', props)} onClick={() => jump(0, 'direct')}>{publicQuestion}</button>
      <button className={x.message} {...pin('transport', props)} onClick={() => jump(step === 3 ? 1 : 3, 'transport')}>
        <small>阿橘 · 已收到 {step ? received.chars : 0} 字 · 已显示 {step === 3 ? painted.rendered : 0} 字</small>
        {step === 3 ? publicText : step === 0 ? '正在查找站内文章…' : '文字已到达，等待气泡更新…'}
      </button>
      <button className={x.strip} {...pin('tools', props)} onClick={() => jump(2, 'tools')}>
        <FileText size={17}/>{step >= 2 ? article?.title : '等待推荐卡片…'}<small>工具返回</small>
      </button>
      <button className={x.strip} {...pin('citations', props)} aria-expanded={expanded}
        onClick={() => { jump(3, 'citations'); expand(!expanded) }}>
        <BookOpen size={17}/>{expanded ? '收起文章摘要' : '查看引用文章'}<ChevronDown size={15}/>
      </button>
      {expanded && article && <div className={x.excerpt}><p>{article.description}</p><Link to={article.path + '/'}>打开原文 →</Link></div>}
      <div className={x.timeline} data-pin="replay" data-selected={topic.id === 'replay'}>
        <label>回复时间线 <output>{timeline[step].label} · {timeline[step].at} ms</output>
          <input aria-label="回复时间线" type="range" min="0" max={timeline.length - 1} value={step}
            aria-valuetext={timeline[step].label} onFocus={() => choose('replay')} onChange={e => jump(e.target.valueAsNumber, 'replay')}/>
        </label>
        <div>{timeline.map(({ label }, i) => <button key={label} type="button" aria-pressed={i === step}
          onClick={() => jump(i, 'replay')}>{label}</button>)}</div>
      </div>
    </div>
  </Scene>
}
