import { publicEdition } from './edition'
import { ReadingLink } from './ReadingLink'
import { AdapterCheck, AsyncCheck, RecoveryCheck } from './TransferChecks'
import {useEffect,useState} from 'react'
import {transferUnits as units} from './transferPaths'
import { LessonPractice } from './PracticeScope'
import data from './transfer.json'
import zones from './rehearsal.json'
import './markdownLesson.css'
import './coach.css'
import './evidence.css'
import './transfer.css'

function Pick({label,items,i,set}:{label:string;items:string[];i:number;set:(n:number)=>void}){
 return <div className="trial-options" role="group" aria-label={label}>{items.map((x,n)=><button key={x} className="quiet" aria-pressed={i===n} onClick={()=>set(n)}>{x}</button>)}</div>
}
function Client(){
 const [i,set]=useState(0)
 return <>
 <p>在终端单独跑脚本，模型只答一次。给接口加了两个工作进程，服务刚启动，日志里为什么就多了两次请求？</p>
 <p>Python 首次加载模块会执行顶层代码。把调用移进函数，入口用 <code>if __name__ == "__main__":</code> 保护，导入时就只定义如何调用。模块缓存通常只在当前解释器内生效。</p>
 <h2>在没有模型的环境试一遍</h2>
 <pre>uv sync --frozen{'\n'}uv run python word_count.py{'\n'}uv run python -c "import call_llm, llm_client"</pre>
 <p>第一个脚本读 JSON，按英文单词计数。示例里 api 和 python 都出现两次，同频按字母排序。最后一条命令应当安静退出。把样例换成空数组，应得到空字典。把 text 换成数字，应看到出错的行号。</p>
 <h2>换一份响应，哪些结果能交给调用方？</h2>
 <Pick label="模拟响应" i={i} set={set} items={['正常','超时','空白正文','达到上限','限流']}/>
 <div className="md-result" role="status"><strong>{['stop · 10%','timeout','empty_response','incomplete','http_429'][i]}</strong>{['请求成功、正文有内容，服务也明确结束。这些还不能证明 10% 用在了正确对象上。','没有等到结果。先核对请求标识和服务日志，写操作不能直接重发。','一个合法的响应包也可能没有文字。这个纯文本客户端会报告失败。','已有可见片段，但可能漏掉最后的例外。保留给排查用，避免当作完整回答。','读取错误状态，限制重试次数，别把错误说明当作正文。'][i]}</div>
 <p>从 TypeScript 迁移时，把网络请求留在客户端方法里。Python 的类型标注方便阅读，网络返回仍要在运行时校验。先替换传输层测试这些分支，再单独连本机模型。</p>
 </>
}
function Tools(){
 const [size,resize]=useState(0),[q,choose]=useState(1)
 const r=data.rag[size*3+q]
 return <>
 <p>普通商城在大促时把错误上报采样率调到 100%。客服工作台另有规定，始终固定为 10%。把两条规定交给同一个模型，问法变了，结果也变了。</p>
 <Pick label="问题" items={['比较两份规定','只问客服','问年假']} i={q} set={choose}/>
 <Pick label="每块字符上限" items={['64 字符','180 字符']} i={size} set={resize}/>
 <div className="md-result" role="status"><strong>{r.question}</strong>
 <small>切成 {r.count} 段 · 取回 {r.ids.join('、')}</small>
 <p>本机模型草稿</p><blockquote>{r.draft}</blockquote>
 <p>按已知题的原句核对</p><blockquote>{r.answer}</blockquote></div>
 <p>先固定问法，只改块长。64 字符切出 12 段，180 字符切出 4 段。两次都取前两段，客服例外都在请求里。单问客服时，模型两次都抄了商城的比例。对照问法能暴露问题，六次记录还无法说明哪种切分普遍更好。</p>
 <h2>同一个问题，四条执行路径</h2>
 <p>在 rag_demo.py 中，LangChain 把两份节选切块，用 BGE-M3 建索引，再把取回的原文发给本机 Qwen。固定题另用逐句匹配核对。这里预先知道要找什么，换个问法也可能拒答。</p>
 <div className="md-result"><strong>LangGraph · 本次分支</strong>{q===2?'检索 → 依据不足 → 结束。没有调用模型。':'检索 → 生成草稿 → 取原句交付。草稿与原句分开保存。'}</div>
 <p>命令行的检索实验保留年假问题的草稿作对照。状态图提前判断，缺依据时省掉这次生成。比较两条路径，要看节点留下的增量。</p>
 <details><summary>工具是模型选的，还是程序调用的？</summary>
 <p>工单样例换用 create_agent。本机模型输出 JSON，适配器检查工具名和原请求里的编号，再交给工具。DEMO-101 返回待审批，DEMO-404 未查到。最终文字直接取自回执。这里验证了适配层和调用链，模型没有原生发出工具调用。</p>
 <p>另一路由 Python MCP 客户端启动同一个 Node 包 0.2.0，直接调用清单与组件工具。三套项目的六份结果和上一批一致。损坏清单返回 INVALID_PACKAGE_JSON，列组件仍成功。<a href="/courses/research-agent/hosts/">查看上次的宿主对照</a></p></details>
 </>
}
function Stream(){
 const [i,set]=useState(0)
 return <>
 <p>在本机实验里选“只问客服”。先发一次普通请求，再选“逐段接收”。两次都从同一份原文摘录，发送间隔由实验程序设定，不能拿来测模型速度。</p>
 <pre>{'POST /rag\n'+JSON.stringify({question:data.rag[1].question},null,2)}</pre>
 <p>空白、错类型、多余字段返回 422。合法问题缺证据返回 200 和 insufficient_evidence。检索上游在响应开始前超时可以返回 504，其他上游故障返回 502。</p>
 <Pick label="模拟传输" items={['正常结束','报错','断开','主动取消']} i={i} set={set}/>
 <div role="status" className="md-result"><strong>200 → source → delta → {['… → done','error','EOF','abort'][i]}</strong>{['已完整收到。检查业务状态再决定能否加入历史。','响应头已经发出，后续错误用事件通知。保留片段供查看。','连接关闭但缺完成标志。标记中断，不能拿半句话继续追问。','先撤销旧请求写入资格，再中止读取。观察服务端活跃流是否减少。'][i]}</div>
 <p>POST 用 fetch 读取响应体。网络块可能带半个汉字，也可能带好几个事件。先增量解码，留下没遇到空行的尾巴，再按本实验每条一行 data 的约定处理。换通用 SSE 数据源还要支持多行及不同换行符。</p>
 <p>客户端取消能中止读流。若检索已经交给另一个服务，要确认那次计算是否停止，还得检查对方的日志。</p>
 </>
}
const fmt=(xs:number[])=>'['+xs.map(x=>Number(x.toFixed(3))).join(', ')+']'
function Mask({option,select}:{option:number;select:(n:number)=>void}){
 const [i,set]=useState(1)
 const a=data.attention,r=a.variants[option]
 return <>
 <p>试着回答一个具体问题。第二个位置需要从前面收集信息，跟第三个位置最合拍。做下一词预测时，它可以用第三个位置的值吗？</p>
 <p>查询 Q 用来匹配，每个键 K 给出匹配特征，实际拿走的内容来自 V。这里把投影后的三组向量直接给出，跳过训练。</p>
 <div className="e-grid">{['Q','K','V'].map((x,n)=><div key={x}><b>{x}</b>{[a.q,a.k,a.v][n].map((row,j)=><span key={j}>{fmt(row)}</span>)}</div>)}</div>
 <Pick label="查询位置" items={['第一行','第二行','第三行']} i={i} set={set}/>
 <Pick label="计算条件" items={['缩放并遮挡','去掉缩放','看见后文']} i={option} set={select}/>
 <div role="status" className="md-result"><strong>Q 第 {i+1} 行 × K 的转置 {fmt(r.raw[i])}</strong>
 <p>归一化前 [{r.raw[i].map((x,n)=>r.mask&&n>i?'−∞':Number((x/(r.scale?Math.sqrt(2):1)).toFixed(3))).join(', ')}]</p>
 <p>权重 {fmt(r.weights[i])}</p>输出 {fmt(r.values[i])}</div>
 <p>按默认第二行手算。前两项点积为 1 和 2，分别除以 √2。第三项不可见。把第一项的指数除以两个可见项的指数和，得到约 0.330。另一项约 0.670，于是输出是 0.330 × [1, 0] + 0.670 × [0, 2]，约为 [0.330, 1.340]。</p>
 <p>若分量独立、零均值、方差为一，点积的方差随键宽增长。除以键宽的平方根可以稳住量级，减轻 softmax 过早集中在一列的情况。遮挡控制谁能进分母。整行没有可见项时，本实验会报错。</p>
 <p>回到 attention.py，把 V 改成三列。分数和权重应保持三行三列，输出的最后一维随 V 变化。</p>
 </>
}
const whiteboard=[
 ['T01 · Q、K、V 怎么配合？','每个查询给可见的键打分，按行归一化，再加权求和值。只改 V 会改输出，但这一层给定 Q、K 时权重保持不变。'],
 ['T02 · 为什么除以 √dk？','点积随分量累加，常用假设下标准差随 √dk 增长。缩放缓解分数过于悬殊，不能解决看见未来的问题。'],
 ['T03 · 多头比一个头多了什么？','不同投影可以同时形成不同匹配和取值方式，结果拼接后再投影。没有规定某一头一定负责语法。'],
 ['T04 · 顺序从哪里来？','没有位置信息和遮挡时，一起重排输入，输出也随之重排。位置表示可引入相对或绝对位置。因果遮挡本身也限制了方向。'],
 ['T05 · 为什么用 Decoder-only 做续写？','把输入和目标串成一个序列，训练和使用都围绕预测下一个 token。能统一许多续写任务，翻译等任务也可以采用编码器与解码器。'],
 ['T06 · 缓存后还要算什么？','普通稠密注意力预填充对 n 个位置有平方级的配对工作。逐步生成可以沿用已有键值，新查询仍要读历史，缓存也占内存。结合下一节的命中数解释等待。']
]
function Generate({option}:{option:number}){
 const [i,set]=useState(0)
 return <>
 <p id="decode-check">给模型“车 已 到 站”。这里把每个字当一个 token。让它根据“车 已”预测“到”。{option===2?'上一节放开了遮挡，“到”会提前泄露给第二个位置。':'沿用上一节的可见范围，第二个位置只能读“车 已”。'}</p>
 <Pick label="推理阶段" items={['训练','预填充','逐步生成','改第一个词']} i={i} set={set}/>
 <div className="md-result" role="status"><strong>{['输入 车 已 到  目标 已 到 站','输入 车 已  预测 到','追加 到  预测 站','船 已 到  还能直接复用吗？'][i]}</strong>{['目标已经给定，遮住每行的未来位置，可以同时算多处损失。','已知提示可以一起处理。最后一个位置给出下一个 token 的分布，选择后才有新的输入。','保存每层的历史键值，新位置仍要计算自己的查询、键和值，并读取可见历史。','首个位置变了，后续隐藏表示也可能变。即使末尾几个字相同，也不能直接沿用旧的整段缓存。'][i]}</div>
 <p>一次生成中的键值复用和不同请求间的前缀复用需要分开看。后者还取决于服务是否保留并允许复用同一前缀。客户端收到的一个事件也未必只装一个 token。</p>
 <h2>合上材料，白板讲六题</h2>
 {whiteboard.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}
 </>
}
const modes=['New','Same','Tail'] as const
function Latency(){
 const [round,set]=useState(0),[mode,change]=useState(0)
 const r=data.times[round],key=modes[mode]
 const short=r[`short${key}`],long=r[`long${key}`]
 return <>
 <p id="timing-check">本机 Qwen2.5 3B，固定模板和输出上限。短请求重复样例 8 次，长请求 144 次。每轮交替谁先发。在同一长度内先换开头，再原样重发，最后只改末尾数字。</p>
 <Pick label="前缀" items={['换开头','原样重发','只改末尾']} i={mode} set={change}/>
 <label>观察记录 <select value={round} onChange={e=>set(Number(e.target.value))}>{data.times.map((_,i)=><option key={i} value={i}>{i?'第 '+i+' 轮':'七轮中位数'}</option>)}</select></label>
 <div className="e-grid" role="status">{[short,long].map((x,i)=><div key={i}><small>{i?'长请求':'短请求'} · {x.tokens} token</small><b>{Math.round(x.first)} ms</b><span>首段正文</span><p>命中 {x.hit}<br/>首块 {Math.round(x.body)} ms<br/>结束 {Math.round(x.total)} ms</p></div>)}</div>
 <p>{['同一模板仍有少量公共前缀。长请求未命中的输入多得多。','复用范围扩大。对比两列，输入总数已经不能单独解释差距。','长请求仍有大量前缀可复用。改到第三轮，看看哪一列更快。'][mode]}{round===0?' 每个指标独立取中位数。要算等待的间隔，先按同一次请求相减，再汇总。':''}</p>
 <p>第一块可能只有角色或空内容。这里记客户端解析出非空白正文的时刻，屏幕绘制还在后面。42 次请求都返回预期的前八位数字，并因输出上限结束。排队、传输和缓冲没有剥离，不能把时间差全算作模型计算。</p>
 <details><summary>把以前两份记录放在一起，能说省了多少钱吗？</summary>
 <p>Day 11 曾记下输入 14、首段约 430 毫秒，另两次输入 31、首段约 190 和 189 毫秒。输出长度和测量条件不同，单凭三条记录很难归因。</p>
 <p>Day 53 的上下文实验中，完整历史输入 131，命中 130。只留 B 后输入 87，命中 42，未命中反而从 1 增至 45。重新开始时输入 43，命中 37，但可能失去必要信息。先验证回答仍符合任务，再按同一服务当时的计费规则核对输入、命中和输出。这里没有足够的计费依据。</p></details>
 </>
}
function Design({ticket}:{ticket:boolean}){
 const [i,set]=useState(0)
 const prompts=ticket?['同时点两次','改了金额','回执超时','下游不能查']:['旧订单','跨市场','两份规则冲突','缺少订单信息']
 const decisions=ticket?['授权后在事务里按业务键唯一占位。一个执行者发出请求，另一个取已有状态。','先拒绝旧键异参，再为新内容走预览和审批。审批须绑定操作、身份和内容版本。','保留未知状态。先按同一操作号查下游，确认完成再补回执。','若对方也不支持幂等重放，暂停自动重试，交给人工核对。']:['样例按下单日适用。新规 7 月 1 日生效，6 月 30 日下的单仍查旧版。换成按签收日计算时必须换日期。','由已授权订单确定市场，检索前过滤权限与市场。别让模型自行判断哪些私有片段可以看。','对照有效期、权威级别和例外。仍有冲突时附上可核对的来源，交给人工。','先补订单或市场，无法确认时只说明需要哪些材料。不要默认当前地区。']
 return <>
 <p id={ticket ? undefined : "region-check"}>{ticket?'用户请 Agent 提交一笔退款。模型可以补齐参数、解释结果，谁有权决定实际执行？先画出审批发生在哪里，再画一次超时。':'两地客服共用知识库。旧订单今天申请退货，今天的规则恰好变了。先画出数据从入库到引用的路径，再说清每一步用哪个日期。'}</p>
 <div className="md-result"><strong>{ticket?'提议 → 服务端核权 → 预览与审批 → 唯一占位 → 执行 → 对账':'原文与版本 → 分块和索引 → 授权与适用期过滤 → 重排 → 引用核对'}</strong>{ticket?'操作键标识一次业务意图，内容摘要检测误用。保留审批、在途、未知、完成和失败的独立记录。':'保存市场、可见范围、生效和失效时间、来源与原句。日期在有效区间内的版本才有资格进入本次候选。'}</div>
 <Pick label="改变条件" items={prompts} i={i} set={set}/>
 <blockquote role="status">{decisions[i]}</blockquote>
 <p>{ticket?'验证时统计下游执行次数，别只看按钮灰了几次。本地唯一约束防住并发占位，跨服务是否只执行一次还取决于下游契约。':'用边界日、错误市场、无权限和缺资料四类问题检查。分别看应出现的证据、实际引用和拒答。新索引异常时，查询与索引应成对回退。'}</p>
 </>
}
function Round(){
 const [zone,choose]=useState(0),[index,set]=useState(0),[variant,change]=useState(0)
 const [shown,reveal]=useState(false),[end,start]=useState(0),[left,tick]=useState(0)
 const [marks,save]=useState<Record<string,string>>({})
 const rows=zones[zone].rows,cur=rows[index],key=zone+'-'+index
 function reset(){reveal(false);start(0);tick(0)}
 useEffect(()=>{
   if(!end)return
   const id=setInterval(()=>{const n=Math.max(0,Math.ceil((end-Date.now())/1000));tick(n);if(!n)clearInterval(id)},250)
   return ()=>clearInterval(id)
 },[end])
 const gaps=Object.keys(marks).filter(k=>marks[k]==='卡住')
 return <>
 <p>选一道题，先用 90 秒脱稿讲清判断和依据。记住第一处卡顿，核对后换条件再答。自评只在本页保留，刷新后清空。正式作答请进闭卷练习。</p>
 <Pick label="分区" items={zones.map(z=>z.zone)} i={zone} set={n=>{choose(n);set(0);change(0);reset()}}/>
 <label>抽题 <select value={index} onChange={e=>{set(Number(e.target.value));change(0);reset()}}>{rows.map((r,i)=><option key={i} value={i}>{i+1} · {r.prompt}</option>)}</select></label>
 <Pick label="轮次" items={['第一轮','换条件复测']} i={variant} set={n=>{change(n);reset()}}/>
 <div className="md-result"><strong>{cur.prompt}</strong>{variant===1&&<p>{cur.variant}</p>}
 <div className="trial-options"><button className="quiet" onClick={()=>{reveal(false);tick(90);start(Date.now()+90000)}}>{end?'重新计时':'开始计时'}</button>
 <button className="quiet" onClick={()=>{reveal(true);start(0)}}>核对要点</button>{end>0&&<span>{left?left+' 秒':'到时，先停笔'}</span>}</div>
 {shown&&<><p>{cur.check}</p><div className="trial-options">{['卡住','讲清了'].map(x=><button key={x} className="quiet" onClick={()=>save({...marks,[key+'-'+variant]:x})}>{x}</button>)}</div></>}
 <small role="status">第一轮 · {marks[key+'-0']||'未自评'} 复测 · {marks[key+'-1']||'未自评'}</small></div>
 {gaps.length>0&&<details><summary>回看卡顿处 · {gaps.length}</summary>{gaps.map(k=>{const [z,n,v]=k.split('-').map(Number);return <p key={k}><button className="quiet" onClick={()=>{choose(z);set(n);change(v);reset()}}>{zones[z].rows[n].prompt} · {v?'复测':'首轮'}</button></p>})}</details>}
 <p>系统设计另留 15 分钟画图。前端手写单独计时，每题 15 分钟。防抖和节流要画触发时序，并发池要测峰值，LRU 要验证读取后被淘汰的是谁。</p>
 <div className="e-pair"><a href={units[6].path}>客服知识库</a><a href={units[7].path}>工单 Agent</a><a href={units[4].path}>模型六题</a></div>
 </>
}
export function TransferCourse({index}:{index:number}){
 const [local,enable]=useState(false),[option,select]=useState(0)
 useEffect(()=>{
   enable(['localhost','127.0.0.1'].includes(location.hostname))
   const v=Number(new URLSearchParams(location.search).get('mask'))
   if([1,2].includes(v))select(v)
 },[])
 const group=Math.floor(index/3),base=group*3
 const go=(i:number)=>units[i].path+(i>=3&&i<=5&&option?'?mask='+option:'')
 return <article className="md-trial coach retrieval-study transfer-study">
 <a href="/">← 学习首页</a>
 <div className="coach-num">{['用 Python 重做问答','从注意力到首段文字','系统设计与模拟面试'][group]} / 第 {index-base+1} 节</div>
 <h1>{units[index].title}</h1>
 <nav aria-label="本组课节">{[base,base+1,base+2].map(i=><a key={i} aria-current={i===index?'page':undefined} href={go(i)}>{['脚本','检索与工具','接口','手算','生成','首段时间','知识库','工单','模拟面试'][i]}</a>)}</nav>
 {[<Client/>,<Tools/>,<Stream/>,<Mask option={option} select={select}/>,<Generate option={option}/>,<Latency/>,<Design ticket={false}/>,<Design ticket/>,<Round/>][index]}
 {index<6&&<small>实验记录与模拟条件在此回放。{!publicEdition&&local&&index<3&&<a href="http://127.0.0.1:18670/" target="_blank" rel="noreferrer">打开本机采样率实验（需启动服务）</a>}</small>}
 {index===5&&<p><ReadingLink route="latency">博客 · 上下文越长，第一段回答就来得越晚吗？</ReadingLink></p>}
 {index===3&&<p><ReadingLink route="attention">先看图解 · 注意力如何运作</ReadingLink></p>}
 {index===0&&<><AsyncCheck/><p><ReadingLink route="client">订单系统 · 换语言后保留同一组用例</ReadingLink></p>
 <p>用原实作复查超时、状态码和空正文。闭卷时另答，导入模块和发起调用各发生几次，取消后怎样证明资源已经释放？</p></>}
 {index===1&&<><AdapterCheck/><p><ReadingLink route="adapter">调研台 · 哪些比较条件需要保持一致</ReadingLink></p>
 <details><summary>换一份原文，定位错误发生在哪一步</summary>
 <p>用同一份图书馆指南重做这条链。先<a href="/projects/?lesson=import">记录段落编号</a>，再<a href="/projects/?lesson=search">查取回的段落</a>、<a href="/projects/?lesson=request">查发出的证据</a>、<a href="/projects/?lesson=citations">查引用原句</a>，最后<a href="/projects/?lesson=verify">用缺失与冲突样本验收</a>。保留第一处与预期不同的输入或输出。</p></details>
 <p>实作检查适用对象和引用。先闭卷说明工具出错时哪些字段必须保留，再判断一条成功回执能否支持客服规则。</p></>}
 {index===2&&<><RecoveryCheck/><p><ReadingLink route="terminal">流式对话 · 意外断流</ReadingLink></p>
 <p>用结束事件函数重做判断。若服务端可能已保存，请先<a href="/projects/?lesson=lost-ack">查写入回执</a>。两个窗口都改过时，<a href="/projects/?lesson=conflict">比较版本并保留各自草稿</a>。</p></>}
 {index===8&&<><RecoveryCheck switching/><p><ReadingLink route="generation">订单系统 · 改变请求完成顺序</ReadingLink></p>
 <p>把 A1 和 A3 当成两个不同的请求编号，再写结束事件函数。闭卷说明列表顺序与写入资格各由什么决定。</p></>}
 <h2>动手验证与闭卷练习</h2>
 <LessonPractice path={units[index].path}/>
 <nav>{index>0&&<a href={go(index-1)}>← 上一节</a>}<a href={go((index+1)%9)}>{index===8?'回到 Python 实验':'下一节 · '+units[index+1].title+' →'}</a></nav>
 </article>
}
