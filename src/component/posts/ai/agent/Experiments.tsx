import { ArrowLeft, ArrowRight } from 'lucide-react'
import type { LabProps } from '../../../panorama/PanoramaLesson'
import { DataInspector, ScenarioSwitch, ExecutionTimeline } from '../../../panorama/LabControls'
import { agentData } from '../../../../../shared/ai/agentData'
import { agentNodes, agentPaths } from '../../../../../shared/ai/agentLesson'
import { demos, edits, fixtures, modes, pairing, trims, runNames, toolNames, messagePairs, probe, record,
  replay, reportRun, toolRoute } from '../../../../../shared/ai/agentLab'
import type { AgentExperiment as State } from '../../../../../shared/ai/agentState'
import s from './Lab.module.css'

type Panel = { e:State; set:(patch:Partial<State>)=>void; inspect:(id:string)=>void }
function Json({value}:{value:unknown}) {
  return <pre className={s.json}>{JSON.stringify(value,null,2)}</pre>
}
function Choice({label,items,index,pick}:{label:string;items:string[];index:number;pick:(i:number)=>void}) {
  return <ScenarioSwitch label={label} choices={items} value={items[index]} onChange={v=>pick(items.indexOf(v))}/>
}
function Trace({e,set,inspect,guard}:{guard:boolean}&Panel) {
  const {id,source,index,events,current:c,lastModel,cursor,limits}=replay(e,guard)
  const jump=(i:number)=>set(guard?{at:i}:{event:i})
  const end=events.length-1
  const rounds=events.flatMap((event,i)=>event.node==='think'?[i]:[])
  return <>
    <div className={s.row}>
      <select aria-label="运行记录" value={guard?e.guard:id}
        onChange={event=>set(guard?{guard:Number(event.target.value),at:100}:{run:Number(event.target.value),event:0})}>
        {guard&&<option value="0">调整限制 · 沿用 R1</option>}
        {runNames.map((name,i)=>guard&&(i===0||i>6)?null:<option key={name} value={i+1}>R{i+1} · {name}</option>)}
      </select>
      <small>{source}{id===8?' · 裁剪组':''}</small>
      <div className={s.controls}>{rounds.map((i,r)=><button key={i} aria-pressed={c.step===r+1}
        onClick={()=>jump(i)}>第 {r+1} 轮</button>)}<button onClick={()=>jump(end)}>看结果</button></div>
    </div>
    {guard&&e.guard>0&&<small>记录参数 · 最多 {limits.maxSteps} 步 · {limits.tokenBudget} token · 工具超时 {limits.toolTimeoutMs} ms
      {limits.cancelAtMs&&' · 用户在 '+limits.cancelAtMs+' ms 取消'}</small>}
    <div className={s.trace}>
      <div className={s.row}>
        <span><b>{c.label}</b> {c.detail} {c.status&&<code>{c.status}</code>}</span>
        <button className={s.link} onClick={()=>inspect(cursor)}>定位 · {agentNodes.find(n=>n.id===cursor)?.label} <ArrowRight size={14}/></button>
      </div>
      <div className={s.track}>
        <button aria-label="上个事件" disabled={!index} onClick={()=>jump(index-1)}><ArrowLeft size={16}/></button>
        <input aria-label="回放位置" type="range" min="0" max={end} value={index} onChange={event=>jump(Number(event.target.value))}/>
        <span>{index+1} / {end+1}</span>
        <button aria-label="下个事件" disabled={index===end} onClick={()=>jump(index+1)}><ArrowRight size={16}/></button>
      </div>
      <ExecutionTimeline key={source+id} steps={events.map(m=>m.label)} index={index} change={jump} compact/>
    </div>
    <DataInspector items={[[ '模型调用',c.step+' 次'],['工具执行',c.tools+' 次 · '+c.evidence.length+' 份证据'],
      ['累计 token',c.tokens===null?'未知':c.tokens+(c.usage?'  (本轮 +'+c.usage.total+')':'')]]}/>
    <details><summary>展开轨迹与证据 · {c.requests.length} 项本轮请求</summary>
      <small>模型与工具调用来自记录。检查点按代码补出，证据内容取自验收摘要与样本文件。只统计循环内用量。</small>
      <div className={s.list}>{events.map((event,i)=><button key={i} aria-pressed={index===i}
        onClick={()=>jump(i)}>{i+1} · {event.label} {event.detail}</button>)}</div>
      <Json value={{limits,requests:c.requests,usage:lastModel?.usage,evidence:c.evidence}}/>
    </details>
  </>
}
function Loop(props:Panel) {
  const {e,set}=props
  const pair=messagePairs(e)
  return <>
    <Trace {...props} guard={false}/>
    <details><summary>比较谁决定下一步 · 拆开一组工具消息</summary>
      <Choice label="控制模式" items={modes} index={e.mode} pick={mode=>set({mode})}/>
      <div className={s.note}>{['面试教练先查题，再禁止调用工具。程序选好两步。','本站助手可先选工具，达到条件后由程序关闭工具。','模型读到结果再选下一步。程序保留停止权。'][e.mode]}</div>
      <Choice label="消息配对" items={pairing} index={e.pair} pick={value=>set({pair:value})}/>
      <DataInspector items={[['调用 · 示例编号',pair.requests.join(' / ')||'已删除'],['工具返回',pair.results.map(r=>r.id+' · '+r.result).join(' / ')],['配对检查',pair.check]]}/>
    </details>
  </>
}
function Guards(props:Panel) {
  const {e,set}=props
  const p=probe(e)
  return <>
    <div className={s.row}>
      <label>模型上限
        <select aria-label="模型上限" value={e.max} onChange={ev=>set({guard:0,at:100,max:Number(ev.target.value)})}>
          {Array.from({length:10},(_,i)=><option key={i} value={i+1}>{i+1} 步</option>)}
        </select>
      </label>
      <label>预算 {e.budget} token<input type="range" aria-label="预算" min="1" max="20000"
        value={e.budget} onChange={ev=>set({guard:0,at:100,budget:Number(ev.target.value)})}/></label>
      <button className={s.link} onClick={()=>set({guard:0,at:100,max:10,budget:1000})}>试试 1000 token</button>
    </div>
    <small>{e.guard?'正在查看固定记录。调整上方参数可切回本地推演。':'只改变程序的停止条件，模型仍按 R1 提出工具请求。'}</small>
    <Trace {...props} guard/>
    <details open={e.guard===5||e.guard===6||undefined}><summary>独立实验 · 让耗时 2 秒的工具停下来</summary>
      <div className={s.row}>
        <label>超时 {e.timeout} ms<input aria-label="超时毫秒" type="range" min="1" max="5000" value={e.timeout}
          onChange={ev=>set({timeout:Number(ev.target.value)})}/></label>
        <label><input type="checkbox" checked={e.cancel} onChange={()=>set({cancel:!e.cancel})}/>用户在 100 ms 取消</label>
      </div>
      <DataInspector items={[['只停止等待','后台计时到 2000 ms'],['工具响应信号',p.elapsed+' ms · '+p.result],
        ['后续',p.canContinue?'回填结果，继续判断':'外层取消，不再请求模型']]}/>
      <small>工具内部把触发信号统一记作 TOOL_TIMEOUT。外层还会检查用户取消信号。</small>
    </details>
  </>
}
function Tools({e,set}:Panel) {
  const t=toolRoute(e)
  return <>
    <div className={s.row}>
      <select aria-label="选择工具" value={e.tool} onChange={ev=>set({tool:Number(ev.target.value),hop:5})}>
        {toolNames.map((name,i)=><option key={name} value={i}>{name}</option>)}
      </select>
      <div className={s.controls}>
        <button onClick={()=>set({tool:1,visible:15,allowed:15,fixture:0,hop:5})}>R1 · 混合分发</button>
        <button onClick={()=>set({tool:2,visible:15,allowed:3,fixture:3,hop:5})}>R10 · 只接 MCP</button>
      </div>
    </div>
    <div className={s.row}>
      <label><input type="checkbox" checked={t.visible} onChange={()=>set({visible:e.visible^(1<<e.tool),hop:5})}/>模型看得见</label>
      <label><input type="checkbox" checked={t.allowed} onChange={()=>set({allowed:e.allowed^(1<<e.tool),hop:5})}/>分发器能执行</label>
      <small>只修改选中的工具 · 本地推演</small>
    </div>
    <ExecutionTimeline key={t.name} steps={t.stages} index={t.hop} limit={t.last} change={hop=>set({hop})}/>
    <DataInspector items={[['模型工具名',t.name],['分发目标',t.target],['当前环节',t.blocked&&t.hop===t.last?t.blocked:t.stages[t.hop]]]}/>
    <Choice label="虚拟仓库" items={fixtures} index={e.fixture} pick={fixture=>set({fixture,hop:5})}/>
    {t.visible&&t.hop>0&&t.input.path&&<small>请求路径 · {t.input.path}</small>}
    {t.output!==undefined&&<Json value={t.output}/>}
    <details><summary>查看示例目录与验收记录 · MCP / npm pack</summary>
      <small>demo-repo / src / components 测试和故事文件不进入候选列表。</small>
      <div className={s.files}>{demos.map(name=><code key={name}>{/\.(test|stories)\./.test(name)?<s>{name}</s>:name}</code>)}</div>
      <small>历史记录 · 干净目录安装 {agentData.pack.installedVersion} · Inspector {agentData.pack.inspected?'通过':'未通过'} · {agentData.pack.published?'已发布':'未发布'}</small>
      <Json value={agentData.pack}/>
      {agentData.records.map(item=><details key={item.name}><summary>{item.pass?'✓':'×'} {item.name}</summary><Json value={item.detail}/></details>)}
    </details>
  </>
}
function Report({e,set}:Panel) {
  const r=reportRun(e)
  const selected=r.findings[r.index]
  const context=record(8)
  const change=(finding:number)=>set({finding,edit:0})
  return <>
    <div className={s.row}>
      <ScenarioSwitch choices={['R9 · 清单损坏','R10 · 候选截断']} label="报告案例"
        value={e.report===9?'R9 · 清单损坏':'R10 · 候选截断'} onChange={v=>set({report:v.startsWith('R9')?9:10,finding:0,edit:0})}/>
      <small>循环结束后另做了 {r.attempts} 次报告生成尝试</small>
    </div>
    {e.report===10&&<div className={s.note}>模型初稿写了 54 个文件。核对 E-1，看看后面的结构化报告改成了多少。</div>}
    <details><summary>查看循环结束时的模型原话 · 节选</summary><pre className={s.json}>{r.draft}</pre></details>
    <div className={s.controls}>{r.findings.map((_,i)=><button key={i} aria-pressed={i===r.index}
      onClick={()=>change(i)}>结论 {i+1}</button>)}</div>
    <div className={s.note}>{selected.claim} <b>{selected.evidenceIds.join(' · ')||'无引用'}</b></div>
    <div className={s.evidence}>{r.evidence.map(item=><div key={item.id} data-lit={selected.evidenceIds.includes(item.id)}>
      <b>{item.id} · {item.tool}</b><Json value={item.data}/>
      <div className={s.controls}>引用它的结论 {r.findings.map((f,i)=>f.evidenceIds.includes(item.id)?
        <button key={i} aria-label={item.id+' 对应结论 '+(i+1)} aria-pressed={i===r.index} onClick={()=>change(i)}>{i+1}</button>:null)}</div>
    </div>)}</div>
    <Choice label="改写报告" items={edits} index={e.edit} pick={edit=>set({edit})}/>
    <div role="status"><b>{r.problems.join(' · ')||'引用检查通过'}</b> {r.warning??'再读一遍原始数据，核对结论本身。'}</div>
    <details><summary>报告列出的限制 · {r.limitations.length} 条</summary>{r.limitations.map(l=><p key={l}>{l}</p>)}</details>
    <details><summary>R8 · 试着裁剪上下文</summary>
      <Choice label="裁剪方式" items={trims} index={e.trim} pick={trim=>set({trim})}/>
      <div className={s.note}>任务 → {['请求 A → 结果 A → ','结果 A（丢失请求） → ','','检查点（E-1 和短原文） → '][e.trim]}调用组 B → 调用组 C</div>
      <small>上方用三个调用组演示。下方两次实测的模型步数也不同，输入差值不能全部归功于裁剪。</small>
      <DataInspector items={[['完整组',context.full?.promptTokens+' 输入 token · '+context.full?.steps+' 步'],
        ['裁剪组',context.compact?.promptTokens+' 输入 token · '+context.compact?.steps+' 步'],['策略','保留最近两组和检查点']]}/>
    </details>
  </>
}
export default function Experiments({view,change,inspect}:LabProps<State>) {
  const props:Panel={ e:view.experiment, set:patch=>change({...view.experiment,...patch}), inspect }
  const path=agentPaths.find(p=>p.id===view.path)
  const next=path&&agentPaths[agentPaths.indexOf(path)+1]
  return <section className={s.lab} aria-label="本地实验">
    {view.path==='loop'?<Loop {...props}/>:view.path==='guard'?<Guards {...props}/>:view.path==='mcp'?<Tools {...props}/>:<Report {...props}/>}
    {view.node===path?.nodes.at(-1)?.id&&next&&<button className={s.link} onClick={()=>inspect(next.nodes[0].id)}>继续 · {next.title} →</button>}
  </section>
}
