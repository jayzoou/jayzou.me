import { ReadingLink } from './ReadingLink'
import {evidenceUnits} from './evidencePaths'
import { useEffect, useState } from 'react'
import { ArrowRight, RotateCcw } from 'lucide-react'
import { diagnosis, projectLink } from './rag'
import { filterPath, rankingPath, questionPath, labPath } from './retrievalPaths'
import data from './retrieval.json'
import './retrieval.css'

const cases = data.rows
const byId = (id: string) => cases.find(x => x.id === id) ?? cases[4]
const sizes = [3,5,10]
type Row = typeof cases[number]
type Piece = Row['candidates'][number]
const whole = (row: Row, list: Piece[]) => row.needed > 0 && list.filter(x=>x.necessary).length === row.needed
const ranks = (row:Row, key:'v'|'f'|'r', k:number) => row.candidates.filter(x=>x[key]!==null && x[key]!<=k)
const digits = (x:number|null) => x === null ? '—' : x.toFixed(4)
const title = ['阈值会删掉什么','同一批候选，换个顺序']
function Predict({ranking}:{ranking:boolean}){
  const [answer,answerWith]=useState('')
  const [feedback,check]=useState('')
  function verify(){
    const n=Number(answer)
    check(ranking?(Math.abs(n-2/63)<0.00001?'算对了。2 / 63 约为 0.031746，比单路第一的 1 / 61 大。':'两路都在第 3 名，各自贡献 1 / 63。先相加，再保留五位小数。')
      :(n===1?'判断正确。0.7547 保留，0.7322 被删。扩大名额也不会让它回来。':'分别比较 0.7547、0.7322 与 0.74。此时两段都在名额内，先找出哪段过了分数线。'))
  }
  return <details className="rt-drill"><summary>{ranking?'先手算一遍 Q05 的融合分':'先预测 Q08 会留下几段'}</summary>
    <p>{ranking?'采样率条款两路都排第 3。每路贡献 1 / (60 + 名次)。合并后是多少？至少写五位小数。':'两段必要证据分别得了 0.7547、0.7322，排名第一和第二。取前三段，阈值 0.74，模型能读到几段必要证据？'}</p>
    <form onSubmit={e=>{e.preventDefault();verify()}}>
      <input type="number" required min="0" step="any" aria-label={ranking?'融合分':'必要证据段数'} value={answer} onChange={e=>{answerWith(e.target.value);check('')}}/>
      <button className="quiet">核对预测</button>
    </form>
    {feedback&&<p role="status">{feedback}</p>}
  </details>
}
function Oral(){
  const [time,set] = useState<number|null>(null)
  useEffect(()=>{
    if(!time) return
    const timer = setTimeout(()=>set(time-1),1000)
    return ()=>clearTimeout(timer)
  },[time])
  return <section className="rt-section">
    <div className="kicker">DAY 35 / 脱稿复述</div>
    <h2>同一段文字，要走过两条路</h2>
    <p>入库时先给段落留下出处。提问时再沿着出处找回原文。切块丢掉了标题，检索可能找到数字，却找不到数字对应的指标。</p>
    <div className="rt-flow"><b>入库</b><span>规范与章节</span>→<span>切块、记偏移</span>→<span>向量与词项</span>→<span>索引</span></div>
    <div className="rt-flow"><b>提问</b><span>问题</span>→<span>召回、筛选</span>→<span>带出处的上下文</span>→<span>回答与核引</span></div>
    <p>用 90 秒讲给同事听。Q08 的两条规则都排在前面，为什么当时没有收到正文？如果只剩一条，会改查哪里？</p>
    <button className="quiet" onClick={()=>set(time?null:90)}>{time? '还剩 '+time+' 秒 · 停止':time===0?'到时 · 再试一次':'开始 90 秒复述'}</button>
    <details><summary>讲完再核对</summary><p>先对照普通页规则和活动页例外，检查命中与实际入模。旧记录能从当时的路由还原入模内容，结束事件是 length，HTTP 200 只说明请求返回了。如果候选缺一段，往回查切块与召回。如果两段都在候选，只有一段入模，查阈值、名额与上下文裁剪。</p><a className="inline-link" href={diagnosis}>看 Q08 原始排障记录 →</a></details>
  </section>
}
export function Retrieval({ranking}:{ranking:boolean}){
  const [row,select]=useState(byId('Q05'))
  const [k,size]=useState(3)
  const [cut,limit]=useState(55)
  const [active,toggle]=useState(false)
  useEffect(()=>{
    const p=new URLSearchParams(location.search)
    select(byId(p.get('q')||''))
    if(sizes.includes(Number(p.get('k'))))size(Number(p.get('k')))
  },[])
  function change(id:string,n=k){
    select(byId(id)); size(n)
    history.replaceState(history.state,'',location.pathname+'?q='+id+'&k='+n)
  }
  const keep=(x:Piece)=> !active || (x.score!==null && x.score>=cut/100)
  const mode = active?'f':'r'
  const ordered = row.candidates.filter(x=>ranking||x.v!==null).sort((a,b)=>ranking?a[mode]-b[mode]:a.v!-b.v!)
  const picked=(c:Row)=>ranking?ranks(c,mode,k):ranks(c,'v',k).filter(keep)
  const sent=picked(row)
  const found=sent.filter(x=>x.necessary).length
  const target=row.candidates.filter(x=>x.necessary)
  const stats=cases.filter(x=>whole(x,picked(x))).length
  const to=(path:string)=>path+'?q='+row.id+'&k='+k
  const highlight=target[0]??ordered[0]
  return <article className="rt">
    <nav aria-label="进阶检索"><strong>进阶检索</strong>{title.map((t,i)=><a key={t} aria-current={+ranking===i?'page':undefined} href={to(i?rankingPath:filterPath)}>0{i+1} {t}</a>)}{evidenceUnits.slice(1).map((u,i)=><a key={u.path} href={u.path}>0{i+3} {['改写','评估','补查'][i]}</a>)}</nav>
    <header>
      <div className="kicker">{ranking?'DAY 36 — 37':'DAY 33 — 35'}  / 星云商城前端工程规范 v2.4</div>
      <h1>{title[+ranking]}</h1>
      <p>{ranking?'一段讲错误采样率的文字，两路都排第三。合并后升到第一，重排后又掉到第四。只给模型三段，你会用哪一步的结果？':'同事想把相似度低于 0.55 的段落都删掉。先看 Q05 会丢掉什么，再切到 Q10，看留下的段落能不能回答问题。'}</p>
    </header>
    <Predict ranking={ranking}/>
    <section id={ranking ? undefined : "threshold-check"} className="rt-panel" aria-label="检索回放">
      <div className="rt-tools">
        <label>样本<select value={row.id} onChange={e=>change(e.target.value)}>{cases.map(x=><option value={x.id} key={x.id}>{x.id}</option>)}</select></label>
        <div>取前 {sizes.map(n=><button key={n} aria-pressed={n===k} onClick={()=>change(row.id,n)}>{n}</button>)} 段</div>
        <label><input type="checkbox" checked={active} onChange={()=>toggle(!active)}/>{ranking?'模拟重排超时':'启用阈值'}</label>
        {!ranking&&<label><input type="range" min="30" max="90" step="1" aria-label="相似度阈值" value={cut} onChange={e=>{limit(+e.target.value);toggle(true)}}/>{(cut/100).toFixed(2)}</label>}
        <button className="rt-reset" onClick={()=>{change('Q05',3);limit(55);toggle(false)}}><RotateCcw size={14}/> 重置</button>
      </div>
      <h2>{row.question}</h2>
      <div className="rt-note" aria-live="polite"><b>{row.needed?'必要证据 '+found+' / '+row.needed:'资料未给出答案'}</b> {ranking?(active?'超时，沿用融合顺序':'按重排结果取段'):'保留 '+sent.length+' 段'} · 11 道可答题中，{stats} 道证据齐全</div>
      {ranking?<div className="rt-compare">{(['v','f','r'] as const).map((key,i)=><div key={key}><small>{['向量','两路融合','模型重排'][i]}</small><strong>{target.length?target.map(x=>x[key]??'—').join('、'):'—'}</strong><span>{!row.needed?'需拒答':whole(row,ranks(row,key,k))?'取齐':'缺证据'}</span></div>)}</div>:null}
      <div className="rt-list" key={row.id+String(active)+k}>
        <div className="rt-row">{(ranking?['候选段落','向量','词项','融合','重排','采用']:['向量排序','相似度','去向']).map(x=><small key={x}>{x}</small>)}</div>
        {ordered.map((x,i)=><div className={'rt-row'+(x.necessary?' rt-needed':'')} key={x.key}>
          <span>{ranking?x.key:i+1} {x.title}{x.necessary&&<em>必要</em>}</span>
          {ranking?<><span>{x.v??'—'}</span><span>{x.w??'—'}</span><span>{x.f}</span><span>{x.r}</span></>:<div className="rt-meter"><i style={{width:(x.score??0)*100+'%'}}/>{active&&<s style={{left:cut+'%'}}/>}<span>{digits(x.score)}</span></div>}
          <span>{sent.includes(x)?'入模':!ranking&&!keep(x)?'低于阈值':'名额外'}</span>
        </div>)}
      </div>
      <small>绿色标注来自人工对照原文。{ranking?'数字为名次，横线表示该路没有返回。超时只改变采用顺序，仍保留原始重排名次供对照。':'金线标出阈值。最多展示向量前十段，判断用六位小数的回放值。'}</small>
      {ranking?<p><b>{highlight.key} 的融合分</b> {[highlight.v,highlight.w].map(n=>n===null?'0':'1 / '+(60+n)).join(' + ')} ≈ {highlight.rrf.toFixed(6)}。本题实测重排用时 {row.rerankMs} ms。{active?'当前演示超时后的退路，没有重新请求模型。':''}</p>:<p>{row.id==='Q05'?'只有 5.2 给了默认 10%、大促 100% 和运营日历这三个条件。第一名讲分支提交，分数反而更高。':row.id==='Q10'?'规范要求超过 50 行使用虚拟滚动，没给优化前后的性能数据。0.6514 说明话题近，推不出提升比例。':row.id==='Q09'?'这份工程规范没有天文资料。换一个库，结论才可能改变。':row.id==='Q08'?'两段分别限制普通页面和活动页。只有通用规则，无法判断例外。':'对照章节名与问题。找齐证据后，还要单独检查回答有没有改变原文的条件。'}</p>}
      <div className="rt-dots">{cases.map(x=><button key={x.id} aria-pressed={row===x} onClick={()=>change(x.id)}>{x.id} {x.needed?(whole(x,picked(x))?'✓':'缺'):'?'}</button>)}</div>
      <small>✓ 必要段落取齐 缺 至少缺一段 ? 两道需拒答的题不参与命中统计。回放取自一次本机实验，切换参数不会发起请求。</small>
    </section>
    <section className="rt-section">
      <div className="kicker">核对回答 / 同一份文档</div>
      <h2>段落在，回答就对了吗</h2>
      <p>本机用 Qwen2.5 3B 复测了 13 道题。取前五段时，Q05 的采样率条款三次都在。下面是复核摘要，切换上方名额只会回放排名，不会生成新回答。</p>
      <details><summary>Q05 · 比较同一题的三份回答</summary>
        <p>向量检索后，模型说对了平时上报 10%，却转去讲回滚。融合后，它说出了运营日历，又把回滚阈值当成上报条件。重排后，它用灰度发布章节证明大促全报，引用错了段落。</p>
        <p>只把向量名额从 5 改到 3，回答给出了默认 10%、按运营日历判断大促、期间 100%，并引用第 3 段。第 4 段的灰度规则和第 5 段的大屏例外同时离开上下文，不能把改善单独归给其中一段。</p>
      </details>
      <details><summary>Q06 与 Q08 · 用原文核对限定条件</summary>
        <p>Q06 的回滚条件是 JS 错误率超过 0.5%，或 LCP P75 超过相应红线 20%，任一满足就立即回滚。用统一秒数会抹掉大屏的红线差异。新一轮向量前五回答保留了比例与“或”，并引向 [1]。</p>
        <p>历史 Q08 没有正文。这轮本机模型给出了普通页限制和活动页白名单条件，却没有标明出处。能读到答案、能核对引用、能断言历史故障已修复，需要三份不同的证据。</p>
      </details>
    </section>
    {ranking?<section className="rt-section">
      <h2>为什么第三名能赢第一名</h2>
      <p>向量找意思相近的段落，词项检索能抓住文件名和函数名。两路的分数定义不同。倒数排名融合（RRF）只用名次，每出现一次就加 1 / (60 + 名次)，同一段只占一个位置。60 是这次选的常数。</p>
      <p>Q05 的 N 得到两票，合计约 0.03175。J 在向量里排第一，词项没找到它，只得 1 / 61。对比 T02，两个第一指向同一条白名单规则，合并也不会多出一条证据。</p>
      <h2>何时值得多等一次</h2>
      <p>重排器把问题和每段文字放在一起打分。固定融合后的候选再重排，才能把名次变化归给这一步。没进集合的段落没有打分机会。</p>
      <p>把名额从 3 改成 5。三种方法都能取齐 11 道题的证据，重排没有增加覆盖，还多花时间。若只取 3 段，Q05 直接丢了答案。这里沿用向量默认值，保留另外两种做对照。下一轮要加确实漏检的题，再看新顺序能否改善最终答案。</p>
      <details><summary>自己设计一次故障演练</summary><p>回到 Q05，取三段。勾选超时，确认沿用融合顺序，段落 N 应该回来。再想想，若返回了两个相同序号，为什么也要整批回退？因为有一段没有可靠分数，无法还原完整排序。用户主动取消则应停止请求。</p></details>
    </section>:<>
      <section className="rt-section"><h2>段落像不像，和它能证明什么</h2>
      <p>向量把问题和段落放到同一空间。这里用夹角的余弦表示相似度。取前 k 段控制数量，阈值给每段设最低分。Q05 必要段落只有 0.5432，启用 0.55 后，把名额放大到 10 也找不回来。</p>
      <p>再比较 Q09 和 Q10。前者离题，后者问的是文档没有测量的收益。阈值能挡住前者，却留住了后者。需要让回答逐项指回原文，没依据的数字应当留空。</p>
      <details><summary>换个条件，检查自己能否预测</summary><p>选 Q08，拖到 0.74。普通页规则保留，活动页例外消失。此时能答普通页的限制，不能再承诺大促页一定可以整页客户端渲染。把阈值降到 0.73 验证。</p></details>
      </section><Oral/></>}
    {ranking ? <p><a href={evidenceUnits[1].path}>下一节 · {evidenceUnits[1].title} →</a></p>
      : <p>先查阈值有没有删掉必要段落。若候选齐全而请求里缺了一段，去定位 Q08。<a href="#threshold-check">专项验证 · 改变分数阈值</a>。<a href={labPath}>辅助实作 · 按名次融合与回退</a>接收的是名次，无法检查按分数筛选时发生的遗漏。</p>}
    <footer><a className="primary" href={ranking?labPath:to(rankingPath)}>{ranking?'主实作 · 动手写融合与回退':'下一节 · 同一批候选，换个顺序'} <ArrowRight size={17}/></a><a className="quiet" href={questionPath(ranking)}>闭卷练一题 · {ranking?"同池重排":"阈值误筛"}</a><a className="inline-link" href={ranking?to(filterPath):projectLink}>{ranking?'回看阈值实验':'动手定位 Q08'}</a><ReadingLink className="inline-link" route={ranking ? 'ranking' : 'filter'}>博客里的检索实验 ↗</ReadingLink></footer>
  </article>
}
