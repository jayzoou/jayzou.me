import { agentData } from './agentData.js'
import type { AgentExperiment as State } from './agentState.js'

export const runNames = ['正常分析','文件名纠错','最大步数','预算越线','工具超时','用户取消','缺少用量','上下文裁剪','清单损坏','候选截断']
export const modes = ['固定两步','本站助手','手写 Agent']
export const pairing = ['正确配对','删除调用','交换编号','漏掉结果']
export const trims = ['完整上下文','按条删除','保留调用组','加检查点']
export const fixtures = ['示例仓库','坏清单','缺少目录','55 个文件','越界目标']
export const edits = ['原始报告','删除引用','改成 E-9','改错数字','删除限制']
export const toolNames = ['repo_analyze_package_json','repo_list_components','read_component_file','slow_probe']
const serverNames = ['analyzePackageJson','listComponents']
const files: Record<string,string> = agentData.files
export const demos = Object.keys(files)
const candidates = demos.filter(name => !/\.(test|stories|spec)\./.test(name))
const manifest = agentData.records[1]!.detail
const only = agentData.records[4]!.detail
const limit = agentData.records[6]!.detail
const count = !Array.isArray(limit) ? limit.candidates : undefined
export const cap = Number(count)
export function record(id:number) {
  const run = agentData.runs.find(r => r.id === 'R'+id)
  if (!run) throw new Error('Unknown run')
  return run
}

export type Evidence = { id:string; tool:string; path?:string; step:number; data:unknown }
function evidenceData(id:number, tool:string, path?:string) {
  if (path) return files[path] ?? path
  if (tool === toolNames[1]) {
    const scope = { scope:'src/components', exists:true }
    if (id === 10) return { ...scope, candidateCount:cap, scannedEntries:!Array.isArray(limit) ? limit.scanned : undefined, truncated:true }
    return { ...scope, candidates:id === 9 ? only : candidates, truncated:false }
  }
  return id === 10 ? { name:'big-repo',depsCount:0,devDepsCount:0,scripts:[],truncated:false } : manifest
}
type Usage = { input:number; output:number; total:number; cached?:number; reasoning?:number }
export type Moment = {
  node:string; label:string; detail:string; step:number; tools:number; tokens:number|null; evidence: Evidence[]
  requests:string[]; usage?:Usage|null; status?:string; failure?:string; tool?:string; path?:string
}

// Keep the model turns fixed when testing alternate limits. Insert only the program's
// deterministic checks, evidence registration and message pairing between recorded events.
export function timeline(id:number, limits?:Pick<State,'budget'|'max'>) {
  const run = record(id)
  const events:Moment[] = []
  let step=0, tools=0, tokens:number|null=0
  let evidence:Evidence[]=[]
  let requests:string[]=[]
  const add = (node:string,label:string,detail:string,extra:Partial<Moment>={}) =>
    events.push({ node,label,detail,step,tools,tokens,evidence,requests,...extra })
  const block = (code:string) => {
    const reason = code === 'max_steps' ? '模型步数已用完' : code === 'token_budget' ? '累计用量已达预算' : '缺少用量，无法继续计费'
    add('meter','护栏拦截',reason+'，停止执行。',{ status:code, failure:code })
  }
  add('task','接收任务','建立消息历史，清空本轮计数和证据。')
  for (const [i,t] of run.trace.entries()) {
    if (t.event === 'model') {
      add('check','循环入口','检查取消信号、步数和预算，允许下一次请求。')
      step=t.step
      requests=t.requests ?? []
      tokens=t.usage ? (tokens ?? 0)+t.usage.total : null
      add('think','模型 '+step,requests.length ? '提出 '+requests.length+' 项工具请求，等待程序检查。' :
        '没有新工具请求，检查用量与输出。',{ usage:t.usage })
      if (limits && requests.length && tokens !== null && (tokens>=limits.budget || step>=limits.max)) {
        block(tokens>=limits.budget ? 'token_budget':'max_steps')
        return events
      }
      if (requests.length && run.trace[i+1]?.event==='tool') add('meter','允许执行','用量与步数均未达线。保留模型发出的调用消息。')
    } else if (t.event === 'guardrail') {
      block(t.code!)
      return events
    } else if ('tool' in t && t.tool) {
      tools++
      const call = { tool:t.tool, path:'path' in t && typeof t.path==='string' ? t.path : undefined }
      const name = call.path ?? t.tool
      add('execute','工具 '+tools,name+' · '+(t.ok ? '成功' : t.code),{ ...call, failure:t.code ?? undefined })
      if (t.ok) {
        const key = 'E-'+(evidence.length+1)
        evidence=[...evidence,{ id:key,...call,step,data:evidenceData(id,t.tool,call.path) }]
        add('register',key,name+' 登记为 '+key+'。',{ ...call })
      }
      if (run.trace[i+1]?.event==='model' || (!run.trace[i+1] && run.status==='cancelled')) {
        add('pair','回填','按 toolCallId 对应追加结果，下一轮重新检查预算。')
      }
    }
  }
  const cancelled=run.status==='cancelled'
  add(cancelled?'check':'finish',cancelled?'取消':'结束',cancelled?'用户取消，后续没有模型请求。':
    '循环结束。'+(id>=9?'结构化报告另行生成，费用未计入循环。':'检查正文与证据是否足够。'),{ status:run.status })
  return events
}
export function replay(e: State, guard=false) {
  const id = guard ? e.guard || 1 : e.run
  const events = timeline(id,guard && !e.guard ? e : undefined)
  const index = Math.min(events.length-1,guard ? e.at : e.event)
  const current=events[index]!
  const source=guard && !e.guard ? '本地推演 · 沿用 R1 响应' :
    record(id).kind.startsWith('fake') ? '控制流测试 · 假模型' : '真实模型记录 · '+agentData.model
  const end=events[events.length-1]!
  const lastModel=events.slice(0,index+1).reverse().find(event=>event.node==='think')
  const guardNode = id===1 ? end.status==='token_budget'?'budget':'steps' :
    ['','','recover','steps','budget','timeout','cancel','budget'][id]
  const limits = { maxSteps:guard&&!e.guard?e.max:id===3?1:10, tokenBudget:guard&&!e.guard?e.budget:8000,
    toolTimeoutMs:id===5?300:5000, cancelAtMs:id===6?100:undefined }
  return { id, source, index, events, current, end, lastModel, limits, cursor:guard?guardNode:current.node }
}

export function messagePairs(e:State) {
  const requests = ['A · 分析依赖','B · 列出组件']
  const results = ['依赖摘要','组件清单'].map((result,i) => ({
    id: (e.pair===2 ? 1-i : i) ? 'B' : 'A', result,
  }))
  if (e.pair===3) results.pop()
  return { requests:e.pair===1?[]:requests, results, check:[
    '两个结果都能找到原请求。','缺少 assistant 的工具调用，两个结果都失去来源。',
    '编号齐全，但依赖和组件的结果挂反了。','B 没有对应结果，调用组不完整。',
  ][e.pair] }
}

export function probe(e:Pick<State,'timeout'|'cancel'>) {
  const elapsed=Math.min(e.cancel ? 100 : Infinity,e.timeout,2000)
  const result=e.cancel && elapsed===100 ? 'cancelled' : elapsed<2000 ? 'TOOL_TIMEOUT' : '成功'
  return { elapsed,result,waitOnly:2000,canContinue:result!=='cancelled' }
}

export function toolRoute(e:State) {
  const name=toolNames[e.tool]!
  const remote=e.tool<2
  const visible=!!(e.visible & (1<<e.tool)), allowed=!!(e.allowed & (1<<e.tool))
  const target=serverNames[e.tool] ?? '本地函数'
  const input = e.tool===2 ? {path:['Button.tsx','Only.tsx','Button.tsx','C0.tsx','../outside.tsx'][e.fixture]} : {}
  const samples:unknown[][] = [
    [manifest,agentData.records[3]!.detail,'此样本只演示缺目录',evidenceData(10,name),agentData.records[7]!.detail],
    [candidates,only,agentData.records[5]!.detail,evidenceData(10,name),'此样本演示清单越界，请切换到依赖分析'],
    [files['Button.tsx'],'可读取 Only.tsx','NOT_FOUND','可读取 C0.tsx','PATH_OUTSIDE_SCOPE'],
  ]
  const outcome = samples[e.tool]?.[e.fixture] ?? '2 秒后完成'
  const blocked=!visible ? '未向模型提供' : !allowed ? 'UNKNOWN_TOOL' : undefined
  const stages=['Host 选择工具','模型提出调用','检查名称映射',...(remote?['Client 调用','Server 处理']:['本地执行']),'返回结果']
  const last=!visible ? 0 : !allowed ? 2 : stages.length-1
  const hop=Math.min(last,e.hop)
  return { name, input, visible, allowed, target, remote, hop, last, stages, blocked,
    output:hop===last ? blocked ?? outcome : undefined, fixture:fixtures[e.fixture],
    cursor:(remote ? ['host','choose','mapping','client','server','verify'] : ['host','choose','mapping','mapping','host'])[hop] }
}

export function reportRun(e:State) {
  const run=record(e.report)
  const report=run.report!
  const index=Math.min(e.finding,report.findings.length-1)
  const evidence=timeline(e.report).at(-1)!.evidence
  const findings=report.findings.map((f,i) => {
    if (i!==index) return f
    const claim=e.edit===3 ? '扫描发现 '+(e.report===9?'20':'500')+' 个候选文件。' : f.claim
    return { claim,evidenceIds:e.edit===1?[]:e.edit===2?['E-9']:e.edit===3?['E-1']:f.evidenceIds }
  })
  const limitations=e.edit===4 ? [] : report.limitations
  const problems:string[]=[]
  for (const f of findings) {
    if (!f.evidenceIds.length) problems.push('结论缺少引用')
    if (f.evidenceIds.some(id=>!evidence.some(v=>v.id===id))) problems.push('引用不存在的证据')
  }
  if (e.report===10 && !limitations.some(l=>/截断|truncat|上限|部分/.test(l))) problems.push('没有声明扫描截断')
  const draft=run.trace.flatMap(t=>'excerpt' in t && typeof t.excerpt==='string'?[t.excerpt]:[]).at(-1)
  return { draft,index,findings,limitations,evidence,problems,attempts:run.attempts,warning:
    e.edit===3 ? '编号存在，但候选数被改错。原始清单只返回 '+(e.report===9?2:cap)+' 项。' :
    e.edit===4 && e.report===9 ? '编号检查通过，但报告遗漏了依赖数量未知的限制。' : undefined }
}

export function describeAgent(path:string,e:State) {
  if (path==='mcp') return toolRoute(e)
  if (path==='report') {
    const r=reportRun(e)
    return { report:e.report, draftExcerpt:r.draft, attempts:r.attempts, finding:r.findings[r.index], evidence:r.evidence, problems:r.problems, warning:r.warning,
      limitations:r.limitations, trim:trims[e.trim], full:record(8).full, compact:record(8).compact }
  }
  const guard=path==='guard'
  const {id,source,current,index,limits,end,lastModel}=replay(e,guard)
  return { id,source,index,...current,usage:lastModel?.usage,limits,
    endOfReplay:{status:end.status,steps:end.step,tools:end.tools,tokens:end.tokens},
    ...(guard ? { separateProbe:probe(e) } : { comparison:modes[e.mode], separatePairing:messagePairs(e) }) }
}
