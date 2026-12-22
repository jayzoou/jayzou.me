import { Braces, Database, Layers3, Monitor, Server, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { sdkHelpPath, sdkPaths, sdkNodes, sdkRevision } from '../../../../../shared/ai/sdkLesson'
import { gradeRun, protocolRun, runLab, sessionRun, toolRun } from '../../../../../shared/ai/sdkLab'
import type { SdkExperiment } from '../../../../../shared/ai/sdkState'
import { initialView, selectNode, encodeView, decodeView } from '../../../../lib/sdkView'
import type { Lane } from '../../../panorama/FlowMap'
import PanoramaLesson, { type PanoramaCourse } from '../../../panorama/PanoramaLesson'
import Experiments, { LabLink } from './Experiments'

const lanes: Lane[] = [
  { id:'ui', title:'用户界面', subtitle:'聊天与题卡', icon:<Monitor/>, color:'#8ec7ff' },
  { id:'client', title:'前端逻辑', subtitle:'React · useChat', icon:<Braces/>, color:'#bca9fa' },
  { id:'server', title:'应用服务', subtitle:'Next.js 路由', icon:<Server/>, color:'#83dbbd' },
  { id:'sdk', title:'AI SDK', subtitle:'服务端 · 库', icon:<Layers3/>, color:'#ffb466' },
  { id:'model', title:'大模型', subtitle:'DeepSeek', icon:<Sparkles/>, color:'#ff9fa9' },
  { id:'data', title:'数据与工具', subtitle:'题库 · PostgreSQL', icon:<Database/>, color:'#e6d280' },
]
const labels: Record<string,string> = {
  protocol:'你好青梧 · 协议回放', tools:'面试题库 · 本地筛选', grade:'结构化评分 · 样本评级', session:'会话与回执 · 模拟数据库',
}

function payload(key: string, e: SdkExperiment) {
  const stream = protocolRun(e)
  const tool = toolRun(e)
  const grade = gradeRun(e)
  const saved = sessionRun(e)
  const user = { id:'u1', text:'向青梧问好' }
  const trigger = e.failure === '重做失败' ? 'regenerate-message' : 'submit-message'
  const data: Record<string,unknown> = {
    user, body:{ sessionId:'demo', revision:4, user, trigger }, trigger, messages:[{ role:'user', content:user.text }],
    stream:{ model:'deepseek-flash', stream:true }, delta:stream.upstream, event:stream.received,
    parts:stream.bubble ? [{ type:'text', text:stream.bubble }] : [], text:stream.bubble, snapshot:stream.state,
    choice:{ type:'tool', toolName:'getQuestions' }, input:tool.input, schema:{ issues:tool.issues }, questions:tool.result,
    answer:tool.output, card:tool.result?.map(q => q.id),
    rubric:{ questionId:'react-m-01', criteria:['concept','mechanism','impact','tradeoff'] },
    format:['missing','partial','clear'], ratings:grade.raw, retry:{ retryable:grade.retryable, corrected:grade.corrected },
    score:{ points:grade.values, score:grade.score ?? null },
    history:{ revision:saved.revision, content:saved.saved }, pending:saved.pending,
    outcome:{ stopped:e.finish === '提交前停止' }, revision:{ before:4, after:saved.revision, check:e.lock },
    receipt:saved.committed ? { type:'data-session-commit', data:{ sessionId:'demo',revision:5 }, transient:true } : null,
    ack:{ received:saved.receipt, pageA:saved.a }, duration:{ total:saved.total, limit:e.duration, result:saved.timeout },
  }
  return JSON.stringify(data[key] ?? '此场景尚未产生该数据', null, 2)
}

const previous = import.meta.glob<[string,string][][]>('/pages/posts/ai/streaming/**/*.txt', { query:'?lesson', import:'default' })
const course: PanoramaCourse<SdkExperiment> = {
  id:'sdk', project:'interview-coach · ai@7.1.1', title:'AI SDK 全景教程', revision:sdkRevision, helpPath:sdkHelpPath,
  intro:<>我给面试教练接入 AI SDK 时，模型和页面都用 SSE。<strong>为什么把回复原样转发，页面却读不懂？</strong>先试「直接接 useChat」，看看浏览器收到了什么。<br/><small>面试教练 · ai@7.1.1 · 本地模拟</small></>,
  paths:sdkPaths, initialView, selectNode, encodeView, decodeView, payload,
  lanes:path => lanes.filter(l => path.nodes.some(n => n.lane === l.id)),
  label:view => labels[view.path],
  legend:path => path.id === 'protocol' ? '图中为 SDK 路径 · 暖色编号定位当前步骤 · 点击连线查看数据' : '点节点看实现 · 点连线看数据 · 模型与网络均为模拟',
  code:{
    ...import.meta.glob<[string,string][][]>('/pages/posts/ai/sdk/**/*.txt', { query:'?lesson', import:'default' }),
    ...Object.fromEntries(Object.entries(previous).map(([path,load]) => [path.replace('/streaming/','/sdk/day11/'),load])),
  },
  build:sdkNodes,
  compareStep:(node,index) => node.steps.findIndex(step =>
    step.file.startsWith('day11/') !== node.steps[index].file.startsWith('day11/')),
  guideHint:(node,e) => {
    if (node.id === 'adapt') return '切到「直接接 useChat」，观察浏览器收到的字段。再换回 SDK 转换。'
    if (node.id === 'lookup') return '把数量改成 5，再试试工程化困难题。返回的数量为什么不一定等于请求数量？'
    if (node.id === 'score') return '把取舍改成 clear，看程序怎样从四个等级算分。'
    if (node.id === 'confirm') return e.finish === '回执丢失' ? '模拟刷新 A，核对数据库里的版本。' : '试试在提交后弄丢回执。'
    return node.example + ' ' + node.tip.question
  },
  cursor:({path,experiment}) => runLab(path,experiment).cursor,
  player:props => <Experiments {...props}/>,
  nodeLab:props => {
    const { node, view, inspect } = props
    const path = sdkPaths.find(p => p.id === view.path)
    const next = path && sdkPaths[sdkPaths.indexOf(path)+1]
    return <>
      {!view.expanded && <small>{node.example}</small>}
      {node.id === 'finish' && <Link to="/posts/frontend/react-for-vue/#heading-6">第一次读 React？试试阿橘的对话框 →</Link>}
      {view.expanded && <Experiments {...props}/>}
      {path?.nodes.at(-1) === node && next && <div><LabLink inspect={inspect} id={next.nodes[0].id} title={next.title}/></div>}
    </>
  },
}
export default function SdkPanorama() {
  return <PanoramaLesson course={course}/>
}
