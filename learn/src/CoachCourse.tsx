import {useEffect,useState} from 'react'
import {coachOverview,coachQuestions,coachUnits as units} from './coachPaths'
import {blind} from './foundation'
import {blog} from './course'
import lab from './coachExample.json'
import './markdownLesson.css'
import './coach.css'

const original=lab.questions[0]
const names=['概念','机制','影响','取舍']
function Pick({items,value,choose,label}:{items:string[];value:number;choose:(i:number)=>void;label:string}){
  return <div role="group" aria-label={label} className="trial-options">{items.map((name,i)=>
    <button className="quiet" key={name} aria-pressed={i===value} onClick={()=>choose(i)}>{name}</button>)}</div>
}
function Messages(){
  const [layer,select]=useState(1)
  const [stage,go]=useState(0)
  const [mode,display]=useState(0)
  const [bad,breakProtocol]=useState(false)
  const body=lab.deltas.slice(0,stage===0?1:3).join('')
  const visible=stage===3||(stage!==2&&!bad)
  return <>
    <p>在这个 Next.js 项目里，服务端页面先读会话。客户端组件里的 useChat 接收操作，把消息发到 /api/chat。只有服务端路由能读模型配置、调用工具和写数据库。</p>
    <p>先停在第一段，再把正文收完。现在刷新，服务端知道你刚才读到的字吗？</p>
    <Pick items={['首段到达','正文收完','提交前刷新','提交后刷新']} value={stage} choose={go} label="时间点"/>
    <Pick items={['Core 输出','UI 消息','聊天气泡']} value={layer} choose={select} label="观察位置"/>
    <Pick items={['普通模式','显示思考区']} value={mode} choose={display} label="展示模式"/>
    <button className="quiet" onClick={()=>breakProtocol(!bad)}>{bad?'恢复 UI 消息协议':'错接普通文本流'}</button>
    <div className="md-result" aria-live="polite">
      <strong>{layer===0?'streamText · 服务端':layer===1?'useChat · parts':'页面 · 回答'}</strong>
      {layer===0?<p>{body}</p>:visible?<>{mode===1&&(layer===1?<p>reasoning · 单独一段（示意）</p>:<details><summary>思考区</summary>展示用占位，不拼进题面。</details>)}{layer===1&&<p>tool-getQuestions · 已有两道原题</p>}<p>{layer===1?'text · ':''}{body}</p></>:<p>{stage===2?'读回旧版本，没有这份回答。':'客户端读不到约定的事件。'}</p>}
      <small>{stage===3?'数据库 v1 · 已有提交回执':'数据库 v0 · 尚无本轮回执'}</small>
    </div>
    <p className="trial-caption">文字取自本地受控回放。这里模拟不同时间点和解码方式。错接时只换客户端读取方式，提交后刷新直接读保存的消息，因此仍能恢复。</p>
    <h2>沿着同一条请求往下查</h2>
    <p>Core 的 streamText 产生增量。路由把增量转换为 UI 事件。同一 id 的 text-start、text-delta 和 text-end 组成一段正文。普通 SSE 也能传字，但默认的 UI 消息读取器需要这些事件。只想传纯文本时，两端要约定同一种文本协议。</p>
    <details><summary>查看本次抽题的真实事件顺序</summary><p>{lab.events.join(' → ')}</p></details>
    <p>若 parts 已有正文，检查组件有没有只读第一段，或把正文放进了折叠区。若当时显示正常，刷新才丢，查 data-session-commit 以及读回的身份、会话号和版本。看到 finish 只能说明生成已结束。</p>
    <p>本地排查先请求 /api/ping，再查看页面发出的请求。ping 成功只能证明这个路由能响应。生产构建和浏览器里的逐段显示要分别验证。</p>
  </>
}
function Tool(){
  const [topic,t]=useState(0),[level,d]=useState(1),[amount,n]=useState(0)
  const query={topic:['react','performance','engineering','other'][topic],difficulty:['easy','medium','hard'][level],count:[2,5,0,1.5][amount]}
  const valid=topic<3&&Number.isInteger(query.count)&&query.count>=1&&query.count<=5
  const found=valid?lab.questions.filter(q=>q.topic===query.topic&&q.difficulty===query.difficulty).slice(0,query.count):[]
  return <>
    <p>“抽五道 React 中等题。”这句话里没有一道题的编号。跟着请求走一遍，找出编号第一次出现的位置。</p>
    <Pick items={['React','性能','工程化','未知主题']} label="主题" value={topic} choose={t}/>
    <Pick items={['简单','中等','困难']} label="难度" value={level} choose={d}/>
    <Pick items={['2 道','5 道','0 道','1.5 道']} label="数量" value={amount} choose={n}/>
    <div className="md-result" aria-live="polite">
      <strong>第一次生成 · 给出参数</strong><p>getQuestions({JSON.stringify(query)})</p>
      {valid?<><strong>服务端工具 · 找到 {found.length} 道</strong>
      {found.map(q=><p key={q.id}><b>{q.id}</b> · {['react-m-01','react-m-02','perf-m-01','eng-m-01'].includes(q.id)?'可评分':'仅讨论'}<br/>{q.title}</p>)}
      <strong>第二次生成 · 应当如何回答</strong><p>{!found.length?'说明没找到，请换个条件。':found.length<query.count?'说明只有 '+found.length+' 道，按返回顺序逐一出题。':'按返回顺序出题，不附答案。'}</p></>:<p>参数无效。拒绝执行查询，不显示题卡。</p>}
    </div>
    <p>这里按项目七条原始记录模拟查询。主题和难度按枚举校验，题量只能是 1 至 5 的整数。即使请求来自模型，服务端也要检查。合法的空结果能证明查过，参数被拒绝时连查询都没执行。</p>
    <h2>为什么页面要单独画题卡</h2>
    <p>第二次生成只负责表达。把工具返回的原题绑到“开始练习”，就算生成文字里抄错一个字符，练习仍会打开原题。七道题中只有四道配了评分标准，另三道可以讨论。</p>
    <p>下一节用 React、中等、2 道这次查询的第一道题。本机演示中路由限定首步调用工具，第二步关闭工具，最多执行两次生成。两步各报告 30 个 token，合计 60。这是模拟用量。工具查询本身没有第三次模型调用。</p>
    <details><summary>核对 React 两道中等题的生成原文</summary><p className="md-result">{lab.deltas.join('')}</p></details>
  </>
}
const explanations=[
 ['把下标说成永久身份。','断言插入后不会错，和下标变化相矛盾。','否认重排风险。','没给可用的替代方案。'],
 ['明确提到同级列表中同一项。','解释了头插改变索引，旧组件可能被另一项复用。','没讨论重排后的局部状态。','没提出替代下标的选值条件。'],
 ['限定在同级列表和前后两次渲染。','点出头插后索引变了。','指出未受控输入可能留在错误行。','给出数据自带、稳定且同级唯一的 ID。']
]
function Grade({sample}:{sample:number}){
  const [scores,set]=useState([-1,-1,-1,-1])
  const [show,open]=useState(false)
  const done=!scores.includes(-1)
  const checks=[[0,0,0,0],[25,25,0,0],[25,25,25,25]][sample]
  const runs=lab.runs.slice([0,1,4][sample],[1,4,5][sample])
  return <>
    <div className="md-result"><strong>作答原文</strong><p>{lab.samples[sample]}</p></div>
    <p>每项都找一句原文作依据。没提或说错给 0 分，只说了一部分给 12 分，解释完整给 25 分。</p>
    {Object.values(lab.rubric).map((rule,i)=><section className="coach-rule" key={rule}>
      <b>{names[i]}</b> {rule}
      <Pick items={['0 分','12 分','25 分']} value={[0,12,25].indexOf(scores[i])} choose={n=>set(scores.map((x,j)=>i===j?[0,12,25][n]:x))} label={names[i]}/>
      {show&&<p>逐项复核 · {checks[i]} 分。{explanations[sample][i]}</p>}
    </section>)}
    <p aria-live="polite">{done?'你的判断 · '+scores.reduce((a,b)=>a+b)+' 分':'还有 '+scores.filter(x=>x<0).length+' 项可判断'}</p>
    <button className="primary" onClick={()=>open(!show)}>{show?'收起对照':'对照模型与原文'}</button>
    {done&&sample===1&&<a className="coach-next" href={units[3].path+'#marks-'+scores.join('-')}>带着这四项判断，去选下一句追问 →</a>}
    {show&&<div className="md-result" aria-live="polite">
      <strong>模型原判 · {runs.map(x=>x.score).join(' / ')} 分</strong>
      <p>{names.map((n,i)=>n+' '+({missing:0,partial:12,clear:25}[Object.values(runs[0].levels)[i] as 'clear'|'missing'|'partial'])).join(' ')}</p>
      <strong>逐项复核 · {checks.reduce((a,b)=>a+b)} 分</strong>
      <p>{['模型把两项判成部分覆盖。说到了“插入”和“排序”，结论却刚好相反。','三次请求都给了满分。模型给最后两项的分数，在回答里找不到依据。重复结果相同只能说明这三次判断一致。','模型把机制判成部分覆盖。原文同时解释了索引变化和复用对象变化，满足这份量表。'][sample]}</p>
      <details><summary>查看请求编号和分项</summary>{runs.map(r=><p key={r.requestId}>{r.requestId}<br/>{JSON.stringify(r.levels)}</p>)}</details>
    </div>}
  </>
}
function Grading(){
  const [sample,pick]=useState(1)
  return <>
    <p>同一份回答连评三次，分数都一样。换你来审，哪几句话足以支持这些分数？</p>
    <h2>{original.id} · {original.title}</h2>
    <Pick items={['回答 A','回答 B × 3','回答 C','无效结果']} label="作答样本" value={sample} choose={pick}/>
    {sample===3?<><pre>{lab.invalid}</pre><p>这份 JSON 能解析，值却抄成了评分标准。程序只接受 missing、partial、clear。整份拒收，保留草稿，不生成历史记录。零分意味着看过回答并确认四项都没答对。</p></>:<Grade key={sample} sample={sample}/>}
    <h2>分两步检查</h2>
    <p>先查每个字段能否计分，再问原文支不支持这个等级。应用统一算分能消除加法错误。哪怕加法完全正确，模型也可能把“插入”的解释算给“重排”。</p>
    <p className="trial-caption">三档回答来自项目样本。本机 {lab.model}，温度 0.2。无效结果来自第一版请求，三档分数来自调整后的同版请求。复核依据是本题约定，样本量不足以评价模型整体表现。这里不写入个人练习。</p>
  </>
}

function Fruit({row}:{row:string}){
  // Keep the initial note on the same mounted row even before the first edit.
  const [initial]=useState(row==='桃子'?'已预订':'')
  return <label>{row}<input aria-label={row+'的备注'} defaultValue={initial}/></label>
}
function CarriedMarks(){
  const [marks,see]=useState<number[]>([])
  useEffect(()=>{
    const m=location.hash.match(/^#marks-(0|12|25)-(0|12|25)-(0|12|25)-(0|12|25)$/)
    if(m)see(m.slice(1).map(Number))
  },[])
  if(!marks.length)return null
  const gap=marks.includes(0)?marks.indexOf(0):marks.indexOf(12)
  const prompts=['怎样认出同级列表里的同一项？','在开头插一行，原来的下标现在指向谁？',lab.followUp,'选哪个字段作 key？换个顺序以后它还稳定吗？']
  return <div className="md-result"><strong>上节你的判断 · {marks.reduce((a,b)=>a+b)} 分</strong>
    <p>{names.map((name,i)=>name+' '+marks[i]).join(' · ')}</p>
    <p>先补没提到的，再补只说了一半的。按你的分项，下一句会问“{prompts[gap]||'列表永远不会变动时，用下标还有同样的风险吗？'}”</p>
    <p>{gap===2?'这和示例的追问方向一致。':'和下面的示例对照，找出让追问方向改变的那一项。'}</p></div>
}
function Follow(){
  const [kind,ask]=useState(0),[keyBy,setKey]=useState(0),[moved,swap]=useState(false),[added,add]=useState(false)
  const rows=moved?['桃子','苹果']:['苹果','桃子']
  return <>
    <p>把回答 B 交给普通聊天和带评分要求的模型，再和应用按缺口选出的追问比较。哪一句能让你知道接下来要解释什么？</p>
    <div className="md-result"><strong>{original.id} · 已提交的初答</strong><p>{lab.samples[1]}</p></div>
    <CarriedMarks/>
    <Pick items={['普通聊天','给模型评分要求','按缺口追问']} value={kind} choose={ask} label="反馈方式"/>
    <div className="md-result" aria-live="polite">{[lab.plain,lab.guided,lab.followUp][kind]}</div>
    <p>{['话题转向性能，状态错行还没有解释。','第二句话又让人解释刚说过的头插。回答更长了，练习者还是要猜该补什么。','逐项核对后，前两项有依据，第一处空白在重排的影响。让答题者预测可见结果，能分清是背过建议，还是知道原因。'][kind]}</p>
    <h2>试一次真实的重排</h2>
    <p>桃子旁边有一条备注。改一下文字，再交换顺序。切换 key 时示例会重置。</p>
    <Pick items={['用下标','用稳定 ID']} value={keyBy} choose={i=>{setKey(i);swap(false)}} label="列表身份"/>
    <div className="coach-fruit" key={keyBy}>
      {rows.map((row,i)=><Fruit key={keyBy?row:i} row={row}/>)}
      <button className="quiet" onClick={()=>swap(!moved)}>交换顺序</button>
    </div>
    <p>每一行只在挂载时设置初始备注。这里用的是未受控输入框，浏览器把编辑后的值留在原来的 DOM 节点上。下标没变，React 沿用同一位置的节点。换成稳定 ID，节点随数据项移动。若把值按业务 ID 存在外部状态里，输入框可能不再错行，行内其他状态仍要检查。</p>
    <button className="primary" onClick={()=>add(!added)}>{added?'收起补答':'查看这轮补答'}</button>
    {added&&<div className="md-result"><strong>同题补答 · {original.id}</strong><p>{lab.supplement}</p>
      <p>{lab.changes.join('，')}。总分 50 → 100。</p>
      <strong>下一题 · {lab.next}</strong><p>{lab.questions.find(q=>q.id===lab.next)?.title}</p><p>{lab.why}</p>
    </div>}
    <p>前两段反馈来自同一个本机模型。第三段和补答来自受控演示。服务端按身份、会话、题号和初答编号读取原记录，沿用当时的评分标准，合看两次作答。若另一个窗口已提交补答，先取回新版本，保留本地草稿。</p>
    <details><summary>回想一下，列表顺序固定时呢？</summary><p>如果列表永不增删、重排或替换，位置和数据始终对应，这个错位就不会出现。分页换数据仍可能替换同一位置的条目。</p></details>
  </>
}

const key='jay.coach.lesson.preferences.v1'
const fresh=()=>({version:0,style:'',until:0})
const empty=()=>({day:0,profiles:[fresh(),fresh()]})
function read(){
  try{
    const raw=JSON.parse(localStorage.getItem(key)||'null')
    if(Number.isInteger(raw?.day)&&raw.profiles?.length===2&&raw.profiles.every((p:ReturnType<typeof fresh>)=>
      Number.isInteger(p?.version)&&Number.isInteger(p?.until)&&['','先说一句','给个例子'].includes(p?.style)))return raw as ReturnType<typeof empty>
  }catch{ /* A blocked storage area still permits a single-page trial. */ }
  return null
}
function Memory(){
  const [db,view]=useState(empty),[who,pick]=useState(0),[choice,choose]=useState(0)
  const [note,say]=useState('选择只会改变草稿，确认后才会保存。')
  const [session,start]=useState('还没开新会话')
  const [older,keep]=useState<number|null>(null)
  const labels=['先说一句','给个例子']
  const profile=db.profiles[who]
  useEffect(()=>{const stored=read();if(stored)view(stored)},[])
  function select(i:number){
    pick(i);choose(0);keep(null);start('还没开新会话');say('已读取这个身份的记录。');view(read()||db)
  }
  function commit(style:string,base=profile.version){
    const current=read()||db
    if(base!==current.profiles[who].version){
      say('版本冲突。保留草稿，已读回最新记录。');view(current);return
    }
    const profiles=current.profiles.slice()
    profiles[who]={style,version:base+1,until:style?current.day+1:0}
    write({...current,profiles},style?'已确认，有效期一天。':'已删除。下次请求恢复默认。')
  }
  function write(next:typeof db,text:string){
    view(next)
    try{localStorage.setItem(key,JSON.stringify(next));say(text)}catch{say('浏览器未允许存储，只在当前页面有效。')}
  }
  function open(){
    const latest=read()||db,p=latest.profiles[who]
    view(latest)
    start((p.until>latest.day?p.style:'')||'默认追问')
  }
  return <>
    <p>“上次答到哪里”和“下次怎么问我”有不同的保存范围。前者跟着这轮会话走，后者确认后才允许跨会话使用。</p>
    <Pick items={['身份 A','身份 B']} value={who} choose={select} label="测试身份"/>
    <Pick items={labels} value={choice} choose={choose} label="偏好草稿"/>
    <div className="trial-options">
      <button className="primary" onClick={()=>commit(labels[choice])}>确认保存一天</button>
      <button className="quiet" onClick={()=>commit('')}>删除偏好</button>
      <button className="quiet" onClick={()=>{const cur=read()||db;write({...cur,day:cur.day+1},'两个身份的时钟一起前进。')}}>过去一天</button>
    </div>
    <div className="md-result" aria-live="polite">
      <strong>第 {db.day+1} 天 · 版本 {profile.version}</strong>
      <p>当前偏好 · {profile.until>db.day?profile.style:profile.style?'已过期':'未设置'}</p>
      <p>{note}</p>
      <button className="quiet" onClick={open}>开新会话</button>
      <p>最近一次开场 · {session}</p>
    </div>
    <h2>让两个窗口撞在一起</h2>
    <p>先让另一个窗口记住当前版本，再在此处修改并确认。试试从旧窗口保存。想看跨身份隔离，就换到 B 开新会话，然后切回 A。刷新默认回到 A。</p>
    <div className="trial-options">
      <button className="quiet" onClick={()=>keep(profile.version)}>模拟打开另一窗口</button>
      <button className="quiet" disabled={older===null} onClick={()=>commit(labels[1-choice],older!)}>从另一窗口保存{older!==null?' · v'+older:''}</button>
    </div>
    <p>服务端在事务内核对身份和版本。删除也要让版本前进，否则旧请求可能把已撤销的偏好写回来。每次新请求都要检查有效期。撤销不会改写已经生成的文字。</p>
    <p className="trial-caption">这里用本浏览器的独立示例存储模拟先后提交，无法保证真正的并发事务。项目使用 PostgreSQL，身份取自服务端会话，共享演示关闭个人记忆。此处不读取个人记录。</p>
  </>
}
const parts=[Messages,Tool,Grading,Follow,Memory]
const links=['消息','抽题','评分','追问','记忆']
const action=['查协议与恢复','辨认真实题号','解释评分依据','核对补答归属','过期与撤销','解释列表错行']
const pairs=Object.entries(coachQuestions)
export function CoachCourse({index}:{index:number}){
  const [origin,host]=useState(blog)
  useEffect(()=>{if(['localhost','127.0.0.1'].includes(location.hostname))host('http://127.0.0.1:5173')},[])
  const unit=units[index],Part=parts[index]
  const related=pairs.filter(([,q])=>unit?.path===q.path)
  return <article className="md-trial coach">
    <a href={unit?coachOverview.path:'/'}>← {unit?coachOverview.title:'学习首页'}</a>
    <div className="coach-num">面试教练 / {unit?'0'+(index+1)+' 共五节':'课程导览'}</div>
    <h1>{unit?.title||coachOverview.title}</h1>
    {unit?<><nav aria-label="面试教练目录">{units.map((u,i)=><a href={u.path} aria-current={i===index?'page':undefined} key={u.path}>{i+1} {links[i]}</a>)}</nav>
      <Part/>
      <h2>换你来做</h2>
      <p><a href={related[0][1].lab}>项目实作 · {related[0][1].action} →</a></p>
      {related.map(([id])=><p key={id}><a href={blind(id as keyof typeof coachQuestions)}>闭卷练习 · {action[pairs.findIndex(p=>p[0]===id)]} →</a></p>)}
    </>:<>
      <p>一道关于 React 列表的问题，两种答法都得到了高分。跟着题号 {original.id}，从第一段消息查到第二次评分，找出最值得追问的那句话。</p>
      <p>你可以从第一节开始，也可以先读第三节，拿原文和模型的判断对照。</p>
      {units.map((u,i)=><a className="coach-card" key={u.path} href={u.path}><b>0{i+1} {u.title}</b><span>{u.goal}</span></a>)}
      <h2>在本地接着做</h2><p>第二、三、四节的实作可以在站内运行，也能下载离线复测。要把函数接回面试教练，在项目实作里取出交给 Codex 的文档。练习使用示例数据，不会把测试回答送进个人题库。</p>
    </>}
    <p><a href={origin+'/posts/ai/llm-sse-to-ai-sdk/#coach-score'}>博客 · 在 SDK 调用里追一遍题号和分数</a></p>
    {unit&&<nav>{index>0&&<a href={units[index-1].path}>上一节 · {links[index-1]}</a>}{index<4?<a href={units[index+1].path}>下一节 · {units[index+1].title} →</a>:<a href={coachOverview.path}>回顾五节课</a>}</nav>}
  </article>
}
