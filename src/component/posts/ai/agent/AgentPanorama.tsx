import { ChevronDown, Database, Server, ShieldCheck, Sparkles, Wrench } from 'lucide-react'
import { agentNodes, agentPaths, agentHelpPath } from '../../../../../shared/ai/agentLesson'
import { agentRevision, agentData } from '../../../../../shared/ai/agentData'
import { replay, probe, toolRoute, reportRun, record, messagePairs, trims } from '../../../../../shared/ai/agentLab'
import type { AgentExperiment as State } from '../../../../../shared/ai/agentState'
import { initialView, selectNode, encodeView, decodeView } from '../../../../lib/agentView'
import type { Lane, Branch } from '../../../panorama/FlowMap'
import PanoramaLesson, { type PanoramaCourse } from '../../../panorama/PanoramaLesson'
import Experiments from './Experiments'
import LearningLinks from '../../../LearningLinks'
import s from './Lab.module.css'

const lanes: Lane[] = [
  { id:'host', title:'主程序', subtitle:'任务与调度', icon:<Server/>, color:'#8ec7ff' },
  { id:'guard', title:'运行护栏', subtitle:'检查与中止', icon:<ShieldCheck/>, color:'#ffb466' },
  { id:'model', title:'大模型', subtitle:'提出下一步', icon:<Sparkles/>, color:'#bca9fa' },
  { id:'tools', title:'工具层', subtitle:'本地与 MCP', icon:<Wrench/>, color:'#83dbbd' },
  { id:'memory', title:'运行记录', subtitle:'消息与证据', icon:<Database/>, color:'#e6d280' },
]
const branches: Branch[] = [
  {from:'pair',to:'check',label:'回填后继续',back:true},
  {from:'meter',to:'finish',label:'没有新请求'},
]
const labels: Record<string,string> = {
  loop:'分析示例仓库 · 逐步回放', guard:'护栏实验 · 对照运行记录', mcp:'工具路由 · 虚拟仓库', report:'核对报告 · 追溯证据',
}
function payload(key:string,e:State) {
  const { current:c, lastModel } = replay(e)
  const g = replay(e,true)
  const t = toolRoute(e)
  const r = reportRun(e)
  const data:Record<string,unknown> = {
    task:'检查仓库的依赖和组件', limits:{maxSteps:10,tokenBudget:8000}, requests:c.requests,
    usage:{usage:lastModel?.usage,totalTokens:c.tokens}, tool:{name:c.tool,path:c.path,code:c.failure},
    evidence:c.evidence, messages:messagePairs(e), status:c.status,
    max:{ steps:g.current.step,limit:g.limits.maxSteps }, tokens:{total:g.current.tokens,limit:g.limits.tokenBudget},
    timeout:probe(e),signal:{cancelAt:e.cancel?100:null},recovery:record(2).trace.filter(t=>t.event==='tool'),
    catalog:{ visible:t.visible,allowed:t.allowed }, request:{name:t.name,input:t.input}, mapping:{from:t.name,to:t.target,blocked:t.blocked},
    transport:t.remote?'stdio':'本地调用',result:t.output,root:t.fixture,acceptance:agentData.records,package:agentData.pack,
    records:r.evidence,context:trims[e.trim],draft:r.findings[r.index],validation:{issues:r.problems,warning:r.warning},report:r.limitations,
  }
  return JSON.stringify(data[key] ?? '此时还没有这项数据',null,2)
}
const coach = import.meta.glob<[string,string][][]>('/pages/posts/ai/sdk/app/api/chat/route.ts.txt',{ query:'?lesson',import:'default' })
const check = reportRun({ ...initialView.experiment, report: 10 })
const course: PanoramaCourse<State> = {
  id:'agent', title:'AI Agent 全景教程', revision:agentRevision, helpPath:agentHelpPath, project:'scripts/agent-lab',
  opening:openLab=><>
    <p>我让 Agent 分析一个组件仓库。初稿说找到了 54 个文件，工具却只返回了 50 个。<strong>哪个数能当作组件总数？</strong></p>
    <dl className={s.counts}>
      <div><dt>扫过的条目</dt><dd>55</dd></div>
      <div><dt>返回的候选</dt><dd>50</dd></div>
      <div><dt>初稿写的数量</dt><dd>54</dd></div>
    </dl>
    <details>
      <summary>核对这次调用<ChevronDown size={16} aria-hidden /></summary>
      <div className={s.verdict}>
        <small>R10 · {agentData.model} · <time dateTime={agentData.ranAt}>{agentData.ranAt.slice(0,10)} UTC</time><br/>
          工具记录 {check.evidence[0].id} · {check.evidence[0].tool}</small>
        <p><strong>三个数都<em>不能当作组件总数</em>。</strong>工具扫过 55 个条目，只返回了前 50 个候选文件。清单已经截断，初稿写的 54 也没有证据支持。</p>
        <p>我核对这类报告时，会先看工具有没有把清单传完。后来的结构化报告把数字改成了 50，也写清了它数的是什么。</p>
        <blockquote>{check.findings[0].claim}</blockquote>
        <button type="button" data-knowledge-exclude="" onClick={()=>openLab('report',{report:10, finding:0, edit:0})}>
          复查 R10 的候选截断 →
        </button>
      </div>
    </details>
  </>,
  intro:<>从第一轮开始回放，看看模型提出了哪些请求，程序实际执行了几次。</>,
  paths:agentPaths, initialView, selectNode, encodeView, decodeView, payload, build:agentNodes,
  lanes:path=>lanes.filter(l=>path.nodes.some(n=>n.lane===l.id)),
  branches:path=>path.id==='loop'?branches:undefined,
  label:view=>labels[view.path],
  legend:path=>path.id==='loop'?'绿色已走过 · 橙色当前 · 红色异常 · 虚线回到下一轮':
    path.id==='guard'?'连线表示阅读顺序 · 各种停止条件可独立触发':'橙色编号跟随实验进度',
  code:{
    ...import.meta.glob<[string,string][][]>('/pages/posts/ai/agent/**/*.txt',{ query:'?lesson',import:'default' }),
    ...Object.fromEntries(Object.entries(coach).map(([key,load])=>[key.replace('/sdk/','/agent/coach/'),load])),
  },
  compareLabel:'对照循环实现', compareStep:(node,i)=>node.id==='task'?(i===0?1:0):-1,
  cursor:({path,experiment:e})=>{
    if (path==='mcp') return toolRoute(e).cursor
    if (path==='report') return e.edit?'validate':e.trim?'trim':'collect'
    return replay(e,path==='guard').cursor
  },
  progress:({path,experiment:e})=>{
    if (path!=='loop') return
    const { events,index }=replay(e)
    const seen: Record<string,'done'|'error'>={}
    for (const event of events.slice(0,index+1)) seen[event.node]=event.failure?'error':'done'
    return seen
  },
  guideHint:(node,e)=>{
    if (node.id==='task') return '先看第一个模型响应。它提了几项请求？此时实际运行了几个工具？'
    if (node.id==='steps') return '把上限从 2 步改成 3 步，看看最后四个文件有没有被读取。'
    if (node.id==='mapping') return '选 R10，再允许本地读取。哪一步的结果变了？'
    if (node.id==='validate') return e.edit===3?'对照 E-1 里的数量。程序为什么没报错？':'点「改错数字」，看引用检查能发现什么。'
    return node.example+' '+node.tip.question
  },
  supplement:()=>({
    title:'实验来源与本地复跑',
    content:<>
      <p>记录来自 scripts/agent-lab/results，模型为 {agentData.model}，运行日期 {agentData.ranAt.slice(0,10)}。R1、R2、R8～R10 使用真实模型。R3～R7 用固定响应检查控制流程。十组样本不能代表线上成功率。</p>
      <p>仓库中可用 <code>node scripts/agent-lab/mcp-smoke.mjs</code> 检查工具，再用 <code>node scripts/agent-lab/pack-accept.mjs</code> 验证打包与安装。</p>
      <p>重新采集模型记录用 <code>node --env-file=.env scripts/agent-lab/run-agent.mjs</code>。需要配置百炼，会产生模型费用并更新本地记录。</p>
    </>,
  }),
  player:props=><Experiments {...props}/>,
  nodeLab:props=>props.view.expanded?<Experiments {...props}/>:<small>{props.node.example}</small>,
}
export default function AgentPanorama() {
  return <>
    <PanoramaLesson course={course}/>
    <LearningLinks route="loop">工具已经返回结果，为什么下一轮又读了同一页？</LearningLinks>
    <LearningLinks route="read">把工具换成网页读取，试试哪些请求该停下来</LearningLinks>
    <LearningLinks route="report">重新读一遍，报告里的编号还能沿用吗？</LearningLinks>
  </>
}
