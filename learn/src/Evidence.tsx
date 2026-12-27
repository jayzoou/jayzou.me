import { LessonReading, ReadingLink } from './ReadingLink'
import { GoldCheck, RateCheck, RemovalCheck, GraphCheck, Options } from './KnowledgeChecks'
import {useState} from 'react'
import {evidenceUnits as units} from './evidencePaths'
import {filterPath,rankingPath} from './retrievalPaths'
import { LessonPractice } from './PracticeScope'
import {href} from './course'
import data from './evidence.json'
import './markdownLesson.css'
import './coach.css'
import './evidence.css'

function Choices({title,items,value,on}:{title:string;items:string[];value:number;on:(i:number)=>void}){
 return <Options label={title} values={items} value={value} choose={on} />
}
function ranks(numbers:number[]){return numbers.map(n=>n||'缺').join('、')||'无标注依据'}
function Versions(){
 const [state,change]=useState(1),[message,turn]=useState(0),[allowed,set]=useState(true)
 const old=message===0,visible=allowed&&!(old&&state===2)
 return <>
 <p>昨天问“周日几点闭馆”，回答是 17 点，旁边有个 [2]。今天图书馆更新了指南。你要核对昨天那句话，应该打开哪一份？</p>
 <h2>模拟两轮问答</h2>
 <Choices title="资料变化" items={['尚未更新','已上传新版','已清理旧版']} value={state} on={i=>{change(i);turn(0)}}/>
 <Choices title="选择消息" items={state?['昨天的 [2]','今天的 [2]']:['昨天的 [2]']} value={message} on={turn}/>
 <div className="md-result" aria-live="polite"><strong>{allowed?'消息 '+(old?'m1':'m2')+' · 引用 [2]':'无法访问这条消息'}</strong>
 <p>{!allowed?'当前身份无权查看，停止读取。':!visible?'原版本已清理。无法复核昨天的回答。':old?'指南 v1 · 第 3 页 · 第 4 段':'指南 v2 · 第 4 页 · 第 1 段'}</p>
 {visible&&<p>“周日 {old?'17':'18'} 点闭馆。”{old&&state===1?' 这是历史版本。':''}</p>}</div>
 <div className="trial-options"><button className="quiet" onClick={()=>set(!allowed)}>{allowed?'撤销共享':'恢复共享'}</button></div>
 <h2>为什么 [2] 不能直接查全库第二段</h2>
 <p>编号是发出请求时的顺序。两轮都用了 [2]，对应的页码却不同。写入回答时，把消息 ID、编号、库、文件版本、段落位置一起保存。重排可以改变下一轮编号，已经发出的那一轮要保留原表。</p>
 <p>读时先查当前身份能否访问这条消息和文件，再按版本找到页码或标题、文本起止位置，核对原句。查不到原版时说明原因。撤权后服务端也要拒绝原地址。已经下载的文件无法靠这次检查收回。</p>
 <details><summary>本地项目怎样验证这一点</summary><p>上传一份末班车为 20 点的文档，提问后同名更新到 21 点。再点旧段号，仍显示 20 点和历史版本。换成空文件时提交失败，21 点那版仍在。另一次上传的 PDF 只有第一页有文字，系统报告跳过第 2 页。删除文件会一并移除用过它的回答。</p></details>
 </>
}
const mistakes=[
 ['15 秒没数据就断了吗？','多久会断开？','15 秒是心跳间隔。丢掉数字就很难核对提问里混淆的两个阈值。'],
 ['能不能不执行 git hook？','怎样执行 git hook？','禁止跳过和正常执行问的是两件事。'],
 ['只查客服库的大促采样','在商城和客服库查采样','即使同时有权读两库，也要遵守这次选定的范围。']
]
function Rewrite(){
 const [picked,pick]=useState(0),[fault,alter]=useState(0),[fixed,keep]=useState(false)
 const row=data.speech[picked],example=mistakes[fault]
 return <>
 <p>“看板打开多慢就不合格？”规范里写的是“数据大屏”。补上这个术语，检索就有机会找到例外。不过“看板”也可能是普通列表，范围不清时要先问清。</p>
 <Choices title="口语题" items={data.speech.map(q=>q.id)} value={picked} on={pick}/>
 <div className="md-result" aria-live="polite"><strong>{row.raw}</strong><p>补充问法 · {row.rewrite}</p>
 <div className="e-grid">{row.ranks.map((r,i)=><div key={i}><small>{['原问','改写','两路融合','融合后重排'][i]}</small><b>{ranks(r)}</b></div>)}</div><p>{row.comment}</p></div>
 <p className="trial-caption">数字是必要原句在前五段中的名次。每列一组结果，“缺”表示该组没有入选。五个改写由人预先写定，另用本机模型测试回答。</p>
 <h2>试着删掉一个限制</h2>
 <Choices title="风险" items={['数字','否定词','库范围']} value={fault} on={i=>{alter(i);keep(false)}}/>
 <div className="md-result"><p>原问 · {example[0]}</p><p>拟查 · {fixed?example[0]:example[1]}</p><p>{fixed?'保留原句，只在选定且获准的库里查询。':'丢弃改写。'+example[2]}</p></div>
 <div className="trial-options"><button className="quiet" onClick={()=>keep(!fixed)}>{fixed?'再删一次':'恢复原条件'}</button></div>
 <p>服务端先取授权库与本次选择的交集。交集为空就停止。问候可以直接回应，查规定才检索。精确错误码要保留，新增术语另走一路，合并时按文件版本和段落去重。逐词检查能发现数字变化，遇到“允许跳过”这种语义反转还要对照整句。</p>
 </>
}
function Metrics(){
 const [id,set]=useState('M03'),[stage,pick]=useState(1),[k,limit]=useState(5)
 const row=data.table.find(r=>r.id===id)!,step=row.steps[stage],kept=step.ranks.filter(n=>n&&n<=k)
 const first=kept.length?Math.min(...kept):0
 return <>
 <p>M03 问重连逻辑该放在哪一端，还问多久算断线。要核对流式约定、工程规范和浏览器能力三处。先看第一名，再查第三条依据在哪儿。</p>
 <label>选择题目<select value={id} onChange={e=>set(e.target.value)}>{data.table.map(q=><option key={q.id}>{q.id}</option>)}</select></label>
 <strong>{row.question}</strong>
 <Choices title="检索阶段" value={stage} on={pick} items={['向量','融合','同池重排']}/>
 <label>保留前 {k} 段<input aria-label="保留段数" type="range" min={1} max={5} value={k} onChange={e=>limit(+e.target.value)}/></label>
 <div className="md-result" aria-live="polite"><p>入选段号 · {step.ids.slice(0,k).join(' / ')}</p>
 {step.ranks.length?<><p>各组名次 · {ranks(step.ranks.map(n=>n<=k?n:0))}</p><div className="e-grid">
 <div><small>命中</small><b>{first?1:0}</b></div><div><small>首条倒数</small><b>{first?'1 / '+first:0}</b></div><div><small>覆盖组数</small><b>{kept.length} / {step.ranks.length}</b></div><div><small>整题齐全</small><b>{kept.length===step.ranks.length?'是':'否'}</b></div></div></>:<p>这是无答案题。返回相似的段落也不能算命中。固定检索实测 · {data.refusals.find(r=>r.id===id)?.review}</p>}</div>
 <p>命中只要求一组出现。首条倒数只看最靠前的那一组，未找到记 0。把可答题逐题的倒数平均，得到 MRR。若几个条件缺一不可，就再算整题齐全率。必要组按原文位置标注，同一段可以提供两条依据。</p>
 <h2>全组结果 · 固定前五</h2>
 {data.summary[stage].map((m,i)=><p key={i}>{i?'多处取证':'主集可答'} {m.n} 题，命中 {m.hit}，齐全 {m.complete}，MRR {m.mrr}。</p>)}
 <p>主集另有 4 道无答案题。固定检索有 2 道只说资料不足，另两道分别乱引、拒答后继续输出。多处取证的 5 道单算，避免主集中容易答的题掩盖退化。</p>
 <details><summary>只换切分长度，结果变了吗？</summary><p>固定三份文件、重叠上限 64 和 BGE-M3 向量检索。段落编号随切分改变，按版本和原文位置对齐。</p>{data.cuts.map((c,i)=><p key={c.size}>{c.size} token · {c.count} 段 · 本题名次 {ranks(row.cuts[i])} · 两组齐全 {c.metrics.map(m=>m.complete+'/'+m.n).join('、')}</p>)}<p>三种长度在这批题上打平。重叠会重复占用输入，长块可能稀释短条件，单看段数没法定优劣。</p></details>
 </>
}
const modes=['全文','固定检索','核对后补查']
function Compare(){
 const [n,select]=useState(1),[mode,choose]=useState(1),[choice,decide]=useState(-1),[graph,set]=useState(2)
 const row=data.tests[n],run=row.records[mode],g=data.graph[graph]
 return <>
 <p>同一个问题交给同一个本机模型。一次给它全部 43 段，一次只给重排后的前五段，第三次让它先检查缺什么。这十道题里，实际最多再查了一轮。先看它给出的数字，再核对那句话适用于谁。</p>
 <label>十题对照<select aria-label="十题对照" value={n} onChange={e=>{select(+e.target.value);decide(-1)}}>{data.tests.map((t,i)=><option key={t.id} value={i}>{t.id} · {['首屏例外','大促采样','断线重连','灰度回滚','限流重试','首屏指标','外部状态','提交检查','无依据一','无依据二'][i]}</option>)}</select></label>
 <strong>{row.question}</strong>
 <Choices title="同题对照" items={modes} value={mode} on={i=>{choose(i);decide(-1)}}/>
 <div className="md-result" aria-live="polite"><strong>{modes[mode]} · 输入 {run.input} / 输出 {run.output} token</strong>
 <p>{mode===0?'全文一次提交':mode===1?'固定取前五段':'核对 '+run.rounds+' 轮 · '+run.stop}</p>
 {run.text?<blockquote>{run.text}</blockquote>:<p>人工复核 · {run.review}</p>}
 <small>回答所标段号 · {run.refs.join('、')||'未标注'}</small></div>
 {row.id==='M02'&&<>
 <p>对照原文，01-14 规定生产环境默认 10%，大促调整为 100%。02-8 规定客服工作台不参加这次调整，仍用 10%。02-4 是错误码表。</p>
 <h2>下一步你会先查什么？</h2>
 <Choices title="我的判断" items={['扩大候选数','逐项核对结论和出处','只看有几个引用']} value={choice} on={decide}/>
 {choice>=0&&<div className="md-result" role="status">{['两份规定都已送到模型。加候选不能解释它如何用了默认值。','把普通页和工作台分两行，分别标时段、数值和原句。','段号存在也可能指向错误码表。逐条检查它是否支持紧邻的结论。'][choice]} {run.review}</div>}
 </>}
 <details><summary>展开判据和另外两组记录</summary><p>{row.target}</p>{row.records.map((r,i)=><p key={i}>{modes[i]} · {r.input} 输入 · {r.output} 输出 · {r.review}</p>)}</details>
 <h2>先判断缺的是哪一条</h2>
 <p>如果手里只有“工作台遵循大屏例外”，继续查大屏的条款才能得到 4 秒。采样题的两条规定已经齐全，补查器反而生成了材料中没有的数字，程序拦下了这次查询。它多用了 599 个输入 token，最后还是答错。</p>
 <details><summary>采样题再试两次 · 只改提示，再改输出上限</summary>
 <p>保持五段原文和顺序，提示里把对象和时段分开。两项数值都对了，但末尾截断。沿用这份提示，只把上限从 210 提到 420。这次实际输出 243 个 token，正常结束。</p>
 {data.controls.map((r,i)=><div key={i}><b>{i?'再提高上限':'只换提示'} · {r.finish}</b><blockquote>{r.text}</blockquote></div>)}</details>
 <p>十题输入中位数依次为 {data.distribution.map(r=>r.input[0].toLocaleString('en-US')).join('、')} 个 token。统计包含核对调用。全文复用了部分提示缓存，检索也复用了已算好的首轮结果。这里不能据此推断线上哪种更快。只有采样题展示生成原文，其余九题给出逐题复核。</p>
 <details><summary>跟一次真的补查 · A03</summary><p>用户问外部状态要用哪个 API 订阅。首轮给了 01-6、01-15、01-4、03-2 和 03-4。核对器要求再查 useSyncExternalStore，去重后只多了 03-13。第二轮核对器还想查同一个词，但普通题的两轮预算已用完。</p><p>最终 API 选对了，引用 01-15 的示例。标注要求的是 01-6 的规范原句。首轮本来就有这两段，这次补查没有提供新的决定性依据。代码用问题中的比较、重试等措辞把部分题的上限放宽到三轮，仍要检查条件和新增材料。</p></details>
 <h2 id="graph">多找一些关联段落会怎样？</h2>
 <p>从问题里的实体出发，沿同段共现关系走至多两步，加入关联段落，仍然只给重排器 20 个位置。点开 M03，看重排前哪一段已经不在了。</p>
 <Choices title="图候选" items={data.graph.map(t=>t.id)} value={graph} on={set}/>
 <div className="md-result"><p>固定检索 · {ranks(g.before)}</p><p>加入图候选 · {ranks(g.after)}</p><p>原先前五中，没进入新候选池的段落 · {g.excluded.join('、')||'无'}</p></div>
 <p>原来七题材料都齐。扩展后 M03 的 03-2 被挤出，模型也选错了重连位置。先保留基础检索名额，比继续加图的深度更值得试。七题包括五道多处取证和两道对照，样本不足以推断其他知识库的表现。</p>
 <details><summary>图里多了什么？试着合并这两个名字</summary><p>客服工作台和客服中台的向量相似度约 0.785。若超过 0.75 就合并，页面和提供接口的服务会变成一个节点。页面的采样规则也会沿这条错误联系被找出来。实验里只把“客服工作台前端”视为页面的别名，留存每条关系的来源。</p><p>三份资料共 43 段，逐段抽取耗用 13,596 个 token。连同规则结果，73 条关系去重后入库 69 条。再插入一份自写文档，单次抽取用了 171 个 token，涉及 5 个节点。节点由 90 增至 93，关系由 69 增至 74，原有关系逐条未变。</p></details>
 <GraphCheck/>
 <details id="migration"><summary>换编码器后，能切回原索引吗？</summary><p>同样 43 段，一套用 BGE-M3，另一套取本机 Qwen 生成模型的隐层均值做压力测试。向量分别为 1024 和 2048 维，各用自己的查询编码器。两套索引并存。</p>
 {data.migration.map((m,i)=><p key={i}>{['原索引','试切换','回切后'][i]} · 主集齐全 {m.metrics[0].complete}/16 · 多处取证齐全 {m.metrics[1].complete}/5</p>)}
 <p>回切后逐题比对，25 题前五段的 ID 与次序全部恢复。这里检验的是切换流程，替代编码器未经检索优化。持续写入的库还要追平两边的更新和删除。</p></details>
 </>
}
const parts=[Versions,Rewrite,Metrics,Compare]
export function Evidence({index}:{index:number}){
 const Part=parts[index],unit=units[index]
 return <article className="md-trial coach retrieval-study">
 <a href={index?'/':href('citations')}>← {index?'学习首页':'回到指南的引用课'}</a>
 <div className="coach-num">{index?'进阶检索 / 0'+(index+2)+' 共五节':'知识库 / 第四节延伸'}</div>
 <h1>{unit.title}</h1>
 <nav aria-label="进阶检索"><a href={filterPath}>1 阈值</a><a href={rankingPath}>2 重排</a>{units.slice(1).map((u,i)=><a key={i} aria-current={i+1===index?'page':undefined} href={u.path}>{i+3} {['改写','评估','补查'][i]}</a>)}<a href={units[0].path} aria-current={!index?'page':undefined}>引用实验</a></nav>
 <Part/>
 {unit.id==='versions'&&<RemovalCheck/>}
 {unit.id==='rewrite'&&<RateCheck/>}
 {unit.id==='metrics'&&<GoldCheck/>}
 <h2>动手验证，再闭卷讲一遍</h2>
 <LessonPractice path={unit.path}/>
 {index!==3&&<p><LessonReading path={unit.path}/></p>}
 {index===3&&<p><ReadingLink route="compare">博客 · 资料能全部放进上下文，还需要检索吗？</ReadingLink></p>}
 <nav><a href={index===1?rankingPath:index?units[index-1].path:href('citations')}>← 上一节</a><a href={index===3?filterPath:index?units[index+1].path:href('verify')}>{index===3?'从阈值重新试一次':'下一节 →'}</a></nav>
 </article>
}
