import { publicEdition } from './edition'
import { ReadingLink } from './ReadingLink'
import { AccessCheck, LoopCheck } from './AgentChecks'
import { CheckpointCheck, HostCheck, ReplayCheck } from './RunChecks'
import {useState,useEffect} from 'react'
import {researchUnits as units} from './researchPaths'
import { LessonPractice } from './PracticeScope'
import data from './research.json'
import './markdownLesson.css'
import './coach.css'
import './evidence.css'

type Run=typeof data.pages[number]
const scenarios=['两份配置','超时后怎么办','第二页空白','请求被拒']
const labels=['比较默认值','查超时后的行为','第二页只有空壳','唯一一页返回 403']
function Options({name,items,selected,change}:{name:string;items:string[];selected:number;change:(i:number)=>void}){
 return <div className="trial-options" role="group" aria-label={name}>{items.map((x,i)=><button key={x} className="quiet" aria-pressed={selected===i} onClick={()=>change(i)}>{x}</button>)}</div>
}
function Evidence({run}:{run:Run}){
 return <>{run.sources.map(x=><details key={x.id}>
 <summary>[{x.ref}] {x.name} · 核对原文 {x.id}</summary>
 <blockquote style={{overflowWrap:'anywhere'}}>{x.excerpt}</blockquote>
 </details>)}</>
}
function Loop(){
 const [i,set]=useState(0)
 const a=data.pages[0].results[0]
 return <>
 <p>你想比较两份客户端文档的默认超时。第一次调用 readA 已经成功。下一轮模型又要求读 A。它忘了吗？先去找那张回执。</p>
 <div className="md-result"><strong>第 1 步 · readA</strong>调用 {a.id} → 成功 → 证据 {a.ref}<blockquote>{data.pages[0].sources[0].excerpt}</blockquote></div>
 <h2>替模型选下一步</h2>
 <Options name="模拟第二轮" items={['读 B，再结束','又要读 A','调用发信工具','步数只给 1']} selected={i} change={set}/>
 <div className="md-result" role="status"><strong>{['完成 · 3 / 6 步','停止 · REPEATED','禁止 · FORBIDDEN','停止 · STEPS'][i]}</strong>
 {['读 A、读 B、提交，各用一步。两条成功回执都能找到。','编号可以是新的，同一任务、同一版页面和相同参数仍然指向同一次读取。这里保留 A，停止重复。','工具清单只有 readA 和 readB。页面里即使写着“发邮件”，也没有调用资格。','第 1 步就已经用完预算。B 没读，A 仍可单独交付。'][i]}</div>
 <p>请求和回执靠调用编号配对。结果已经落库，下一轮输入却没带上它，模型就看不到。先核对实际请求，再决定该补回结果，还是限制重复动作。资料版本变了，或者刚才只是超时，重新读一次可能合理。</p>
 <p>工具列表、参数、权限和预算由应用检查。每次换个参数就能绕过简单的重复检测，所以总步数、用量和执行时间要分别设限。</p>
 <small>这里改的是第二步的模拟条件。下一节从第一次成功读取开始，换一份输入试试。</small>
 </>
}
function Read({run,page,select}:{run:Run;page:number;select:(i:number)=>void}){
 return <>
 <p>松果和潮汐是两份自写的客户端文档。试着换一个问题，再换一份页面。每次先打开原文，看看哪一句支持你的判断。</p>
 <Options name="阅读任务" selected={page} change={select} items={labels}/>
 <div className="md-result" aria-live="polite"><strong>{run.results.map(x=>x.name+' · '+x.code).join(' ')}</strong>
 <Evidence run={run}/>
 <p>{['松果默认 7 秒，timeoutMs 用毫秒。潮汐默认 12 秒，deadline 用秒。想把两边都改成 8 秒，要分别填 8000 和 8。','A 写了 TimeoutError。B 只写了设置何时生效。只能说这次读到的段落没提到超时后的行为。','返回了 HTML，正文容器却是空的。脚本还没加载，不能说作者没写。只有 A 能进来源列表。','模拟访问被拒。没有一条原句可供核对，停止比较，保留错误。'][page]}</p></div>
 <h2>“读完”能保证什么</h2>
 <p>先检查访问结果，再检查有没有读到正文，最后才判断哪段话能回答问题。两页都读完时也可能答不全。只取前几千字时，连“没写”都要限定在读到的范围里。</p>
 <p>本地提取器会去掉导航、脚本和页脚，再读正文段落。它不运行网页脚本，也不保证理解所有同义词。没有找到目标词时，应当允许人打开原文复查。</p>
 </>
}
const actions=['按记录继续','拒绝读 B','取消任务']
function Resume({page,choice,set}:{page:number;choice:number;set:(i:number)=>void}){
 const [step,go]=useState(0)
 const a=data.resume.results[0]
 return <>
 <p>先看一次实际重启。三个命令行进程打开同一份本机数据库。每次都从同一个任务编号（示例代号） {data.resume.id.slice(0,8)} 开始查。</p>
 <Options name="重启记录" items={['① 读完 A 退出','② 重启等批准','③ 批准后再启动']} selected={step} change={go}/>
 <div className="md-result" role="status"><strong>已用 {step+1} / 6 步 · A 的调用 {a.id}</strong>
 <p>已存证据 {a.ref}。{['工具结果和任务进度一起提交。','已经提出读 B 的请求，还没读取。重新打开页面也不等于批准。','用原待批编号完成读取，第 3 步提交报告。A 没有重读。'][step]}</p></div>
 <h2>换成你的任务</h2>
 <p>你选了“{scenarios[page]}”。{page===3?'只有一次请求，无法再读 B。':'假设 A 已经读完，在第二步做决定。'}</p>
 <Options name="后续动作" items={page===3?[actions[0],actions[2]]:actions} selected={page===3&&choice===2?1:choice} change={i=>set(page===3&&i===1?2:i)}/>
 <p aria-live="polite">{['继续沿用本次样例的结果。','保留 A，B 记为拒绝。批准只绑定到这次调用，不能拿上一次的批准来用。','模拟在结果落库前取消。先保存取消状态，再中断请求。即使工具继续运行，提交时也必须核对任务版本。'][choice]}</p>
 <details><summary>模型看到的历史能代替这个检查点吗？</summary>
 <p>下面是本机同一组资料的模型输入。数字按“缓存命中 / 未命中”列出，单位为 token。</p>
 {data.contexts.map(x=><div key={x.name}>{x.name} {x.hit} / {x.miss}</div>)}
 <p>完整请求先做了预热。改前缀以后输入长度没变，命中却减少了。裁剪后只剩 B，重置后连 B 也没了。前缀命中只能减少重复计算，不能替你记住授权。这里没有按量账单。</p></details>
 </>
}
function Report({run,choice}:{run:Run;choice:number}){
 const [view,show]=useState(0)
 if(choice===2)return <><h2>已取消 · 没有可发布的报告</h2><p>工具稍后发回的数据不进入来源。上一步若改为拒绝第二次读取，还能交付第一份材料。</p></>
 const lines=run.lines.map(x=>x.text+' ['+x.ref+']')
 const gaps=run.results.filter(x=>!x.ref).map(x=>x.name+' · '+x.code)
 return <>
 <p>先在报告里挑一句话，再按方括号里的编号展开来源。切换到历史，看这份材料属于哪一次调用。</p>
 <Options name="报告视角" selected={view} change={show} items={['报告','导出预览','历史']}/>
 <div className="md-result" aria-live="polite"><strong>{run.status} · {run.id.slice(0,8)}</strong>
 {view===2?run.results.map(x=><p key={x.id}>{x.name} · 调用 {x.id} → {x.ref?'证据 '+x.ref:x.code}</p>):view===1?<blockquote>{['## 有据发现',...lines,'## 缺口',...gaps,'## 本次来源',...run.sources.map(s=>'['+s.ref+'] '+s.name+' · '+s.id)].join('\n')}</blockquote>:<>
 {lines.length===0&&<p>没有可支持结论的材料。</p>}
 {[...lines,...gaps].map(x=><div key={x}>{x}</div>)}</>}
 <Evidence run={run}/></div>
 <p>这里展示导出节选，任务使用示例代号，调用号和证据号缩短到八位。真实导出、历史和页面都读保存好的报告。刷新时若重新跑一遍工具，文档更新后，同一个 [1] 就可能指向另一段话。</p>
 <h2>地址对了，内容还要再查</h2>
 <p>先按任务、调用和证据编号找回本次成功结果。再看引用究竟支持什么。配置项用毫秒，不能把数字 7 原样填进去。引用确实存在，换算仍可能出错。</p>
 </>
}
function Review({available}:{available:boolean}){
 const [i,set]=useState(available?0:2),[visible,show]=useState(false)
 const r=data.review[i]
 return <>
 <p id="revision-check">{available?'你的任务读到了 B。':'你的任务没有可用的 B 正文。'}下面换到三份固定的复核样本，先自己判，再看同一个本机模型在新请求里的意见。每份只准改一次。</p>
 <Options name="复核样本" items={['数字写错','原句正确','没有正文']} selected={i} change={n=>{set(n);show(false)}}/>
 <div className="md-result"><strong>报告原句 · {r.sentence}</strong><blockquote>{r.body||'B 未取得正文'}</blockquote>
 <button className="quiet" onClick={()=>show(!visible)}>{visible?'收起复核':'查看复核与人工核对'}</button>
 {visible&&<><p>{['它把 7 改成了 12，又合并了另外两句话。数字对了，逐字摘录的要求没满足。转给人核对。','评语的 JSON 缺了引号，无法解析。原句与正文一致，所以保留。这里不能算模型判断正确。','它判断证据不足，理由却又写出了 12 秒。该数字仍然没有出处，不放行。'][i]}</p>
 <small>多用 {r.tokens} token · {r.ms} 毫秒 · {r.changed?'提出修改':'未改原句'} · {r.verified?'原文可定位':'人工复核'}</small>
 <details><summary>核对原始回复</summary><blockquote style={{overflowWrap:'anywhere'}}>{r.raw}</blockquote></details></>}</div>
 <p>原本正确的一句没有被改坏，数字错误的一句得到了修订建议，缺正文的一句没有放行。这三例能发现故障，还不足以估计误改率。严格摘录会挡住正确的意译，用在摘要上就需要换一种核对办法。</p>
 </>
}
function Hosts(){
 const [i,set]=useState(0),[count,choose]=useState(-1)
 const run=data.hosts[i]
 return <>
 <p>工具扫过 {data.scanned} 个条目。目录里有一份测试、一份 Storybook 示例和一个子目录。扫描器进入子目录继续找，最终留下这些路径。</p>
 <blockquote>{data.files.join('\n')}</blockquote>
 <Options name="候选数量" items={['七个候选','四个候选','四个组件']} selected={count} change={choose}/>
 <p role="status">{['七是经过的条目数，包含目录、测试和示例。','对。数组有四项，这次扫描也没有截断。','还没读文件导出，无法确认组件总数。'][count]||'只根据这些路径，可以说到哪一步？'}</p>
 <h2>同一份材料，交出两份结果</h2>
 <Options name="同题对照" items={['正常仓库','清单损坏','网页缺正文']} selected={i} change={set}/>
 <div className="md-result" aria-live="polite"><strong>Pi · 模型原话</strong><blockquote style={{overflowWrap:'anywhere'}}>{run.answer}</blockquote>
 <strong>调研台 · {run.status}</strong>
 {run.lines.map(x=><div key={x.text} style={{overflowWrap:'anywhere'}}>{x.text} [{x.ref}]</div>)}
 {run.results.filter(r=>!r.ref).map(x=><p key={x.id}>{x.name} · {x.code}</p>)}
 <Evidence run={run}/></div>
 <p>{['两边的模型都写了七个。清单工具没有扫描组件，原话还把路径归给了它。调研台从组件工具的数组取长度，把路径和调用编号一起保存。','两边都继续列出了两个候选。清单解析失败，依赖数量未知。临时接手仓库时，这份通用回答已经够用。','三个点是这次模型的原始回答。调研台仍可从 A 提取两句，把 B 的错误列在旁边。'][i]}</p>
 <h2>该从哪一层开始查</h2>
 <p>先核对安装包和工作目录，再看工具声明和原始回执。这里 TypeScript 客户端和 LangChain 适配器对三个仓库给出了相同的结果。宿主收到清单错误后，是否继续扫描组件，是下一层的决定。</p>
 <p>上面三题用了 Pi 循环和自写循环，模型均为本机 Qwen2.5 3B 四位量化版。每轮输入摘要和返回文字分别一致。结果只说明这几次交付。若还要跨进程恢复，就单独查证据保存、授权、预算和取消。</p>
 </>
}
export function ResearchCourse({index}:{index:number}){
 const [page,select]=useState(2),[choice,set]=useState(0),[local,enable]=useState(false)
 useEffect(()=>{
  const qs=new URLSearchParams(location.search)
  const p=scenarios.findIndex((_,i)=>String(i)===qs.get('case'))
  const a=actions.findIndex((_,i)=>String(i)===qs.get('decision'))
  if(p>=0)select(p)
  if(a>=0&&!(p===3&&a===1))set(a)
  if(['localhost','127.0.0.1'].includes(location.hostname)){enable(true)}
 },[])
 const path=(i:number)=>units[i].path+'?case='+page+'&decision='+choice
 const run=data.pages[choice===1?4+page:page]
 return <article className="md-trial coach retrieval-study">
 <a href="/">← 学习首页</a>
 <div className="coach-num">调研 Agent / 0{index+1} 共六节</div>
 <h1>{units[index].title}</h1>
 <nav aria-label="调研课程">{units.map((u,i)=><a key={u.path} href={path(i)} aria-current={index===i?'page':undefined}>{i+1} {['循环','读页','重启','报告','复核','换宿主'][i]}</a>)}</nav>
 {index===0?<Loop/>:index===1?<Read run={data.pages[page]} page={page} select={i=>{select(i);set(0)}}/>:index===2?<Resume page={page} choice={choice} set={set}/>:index===3?<Report run={run} choice={choice}/>:index===4?<Review key={choice+'-'+page} available={choice===0&&page<2}/>:<Hosts/>}
 <small>样例回放 · {data.date} · 阅读任务和批准选择会随课节链接传递。{!publicEdition&&local&&<a href="http://127.0.0.1:18650/" target="_blank" rel="noreferrer">打开本机调研台（需启动服务）</a>}</small>
 {index===0&&<LoopCheck/>}
 {index===1&&<AccessCheck/>}
 {index===2&&<CheckpointCheck/>}
 {index===3&&<ReplayCheck/>}
 {index===5&&<HostCheck/>}
 <h2>动手验证，再闭卷讲一遍</h2>
 {index===0&&<p>实作只处理同一版资料，先写步数、回执和重复调用判断。再回到上面的实验，换版本和取消条件复测。</p>}
 {index===1&&<p>先在上面检查能否发出请求，再用实作判断两页读取结果能支持怎样的报告。</p>}
 {index===2&&<p>在恢复函数里处理版本不符、取消和旧批准。闭卷时再解释，为什么调用前检查过版本，提交结果时还要查一次？</p>}
 {index===3&&<p>在报告实作里换掉来源的任务号和调用号。闭卷时说明，即使两份结果数字相同，为什么不能借用旧证据？</p>}
 {index===4&&<p>先核对来源，再判断复核是否改对。<a href={units[3].path+'#replay-check'}>对照历史报告与新执行</a>，想想哪些变化只能另开任务验证。</p>}
 {index===5&&<p>在调用守卫里阻止越权和重复动作。闭卷时再区分流程选择、协议通信和执行权限，指出每一层该看哪条记录。</p>}
 <LessonPractice path={units[index].path}/>
 {index===0&&<p><ReadingLink route="loop">回到手写 Agent · 请求和结果怎样配对</ReadingLink></p>}
 {index===1&&<p><ReadingLink route="read">回到手写 Agent · 提出调用和获准执行</ReadingLink></p>}
 {index===2&&<p><ReadingLink route="checkpoint">调研台 · 三个进程如何接手同一任务</ReadingLink></p>}
 {index===3&&<p><ReadingLink route="report">手写 Agent · 核对报告里的引用</ReadingLink></p>}
 {index===4&&<p><ReadingLink route="review">调研台 · 模型复核和原文核对</ReadingLink></p>}
 {index===5&&<p><ReadingLink route="hosts">博客 · 通用 Agent 能用同一套工具，还要自己做调研台吗？</ReadingLink></p>}
 <nav>{index>0&&<a href={path(index-1)}>← 上一节</a>}<a href={path((index+1)%6)}>{index===5?'从第一次调用重新试一次':'下一节 · '+units[index+1].title+' →'}</a></nav>
 </article>
}
