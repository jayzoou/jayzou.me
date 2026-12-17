import { useState } from 'react'
import { Check, RotateCcw } from 'lucide-react'
import type { RagNode } from '../../../../../shared/ai/rag'
import { defaults, replay, type Experiment } from '../../../../../shared/ai/ragLab'
import styles from '../../../panorama/Panorama.module.css'
import NodeDemo from './NodeDemo'

type Props = { node: RagNode; technical: boolean; step: number; value: Experiment; change: (next: Experiment) => void }

export default function Lab({ node, technical, step, value, change }: Props) {
  const { id } = node
  const { hits, paragraphs, answer, cited, covered, supported } = replay(value)
  const [open, setOpen] = useState(false)
  const [run, setRun] = useState(false)
  const update = (patch: Partial<Experiment>) => { setRun(false); change({ ...value, ...patch }) }
  const reset = <button aria-label="重置图书馆实验" onClick={() => update(defaults)}><RotateCcw size={14}/></button>
  const k = <div className={styles.row}>
    <b>{technical ? '实验参数 K' : '最多保留几条'}</b>
    {[1, 2, 3, 4, 5].map(n => <button key={n} aria-pressed={value.k === n} onClick={() => update({ k: n })}>{n}</button>)}
    {reset}
  </div>
  const drop = <button aria-pressed={value.omit} onClick={() => update({ omit: !value.omit })}>{value.omit ? '恢复周日资料' : '移除周日资料'}</button>
  const numbering = id === 'citation' || (id === 'retrieve' && technical && node.steps[step].label === '映射来源') || id === 'number'
  const toggle = <button onClick={() => update({ wrong: !value.wrong })}>{value.wrong ? '恢复原回答' : '换成周六的时间'}</button>
  if (numbering || id === 'check') return <div className={styles.lab}>
    <div className={styles.row}><b>核对固定回答</b>{reset}</div>
    <div>{answer.slice(0, -3)}<button aria-expanded={open} onClick={() => setOpen(!open)}>[1]</button></div>
    {open && <div className={styles.output}>《图书馆指南》 · {cited?.content ?? '本轮没有这个编号'}</div>}
    {numbering && technical && <div className={styles.row}>
      <span>编号 n =</span>
      <button aria-pressed={value.zero} onClick={() => update({ zero: true })}>index</button>
      <button aria-pressed={!value.zero} onClick={() => update({ zero: false })}>index + 1</button>
    </div>}
    <div className={styles.row}>{id === 'check' ? toggle : drop}
      <button className={styles.secondary} onClick={() => { setOpen(true); setRun(true) }}>运行核对</button>
    </div>
    {run && <div role="status" data-fail={!supported} className={styles.output}>
      {supported ? '通过 · 原文支持这句话。' : !cited ? '失败 · 没有编号 1。' : '失败 · 编号存在，时间或日期不符。'}
    </div>}
    {technical && <small>在副本中测试引用，项目源码保持原样。</small>}
  </div>
  if (['request','encode','validate','stream','progress','capture','diagnose','metrics'].includes(id)) return <NodeDemo id={id} value={value}/>
  if (['retrieve','filter','context','coverage','generate'].includes(id)) return <div className={styles.lab}>
    {k}
    {technical && <div className={styles.mono}>LIMIT $4 · $4 = {value.k}</div>}
    <div aria-live="polite" className={styles.hits}>
      {hits.map(item => <span key={item.n}><b>[{item.n}]</b> {item.content}</span>)}
    </div>
    <div className={styles.row}>{drop}<span className={styles.output} data-fail={!covered}>{covered ? '找到周日时间' : '缺少周日时间'}</span></div>
    <small>本地截取预排样本 · {hits.length} / {paragraphs.length} 段。{id === 'generate' && (covered ? '示例回答为周日 17:00 闭馆。' : '资料不足，应当拒答。')}</small>
  </div>
  if (['parse','chunk','embed','store','schema'].includes(id)) return <div className={styles.lab}>
    <div className={styles.row}><b>分段示意</b>
      <button aria-pressed={!value.grouped} onClick={() => update({ grouped: false })}>按天</button>
      <button aria-pressed={value.grouped} onClick={() => update({ grouped: true })}>按栏目</button>{reset}
    </div>
    <div className={styles.hits}>{paragraphs.map(item => <span key={item}>{item}</span>)}</div>
    <small>{paragraphs.length} 个片段 → {paragraphs.length} 条向量。项目按 token 预算切分。</small>
  </div>
  return <div className={styles.sample}>{node.example}</div>
}

// T03 · frozen output headings from scripts/rag-lab/results/traces.json. No reranker runs here.
const results = [
  ['2.3 instanceof 的语义', '2.2 Big Omega 记号（下界）', '4.2 数组的 length 与索引（简化覆盖）', '5.1 为什么需要 ref', '1）用一个问题/需求引入：对象创建开始失控了'],
  ['11.2 Symbol 不能被隐式转成字符串/数字', '3. 经典问题:有效的括号', '2.3 instanceof 的语义', '4. 给完成、停止和断流各一个去处', '2.2 Big Omega 记号（下界）'],
  ['4. 给完成、停止和断流各一个去处', '9. 完整的 BST 类', '11.2 Symbol 不能被隐式转成字符串/数字', '2.3 instanceof 的语义', '5. 流之外：结构化输出']
]
const target = '4. 给完成、停止和断流各一个去处'

export function RankingLab() {
  const [limit, setLimit] = useState(3)
  return <div className={styles.record}>
    <h2 id="heading-4">RRF 如何合并两路候选？</h2>
    <p>关键词检索和向量检索的分数尺度不同，不能直接相加。RRF 融合只认名次不认分数，同一片段在两路都排得靠前，就更容易排到前面。</p>
    <b>T03 writableFinished 为 false 说明什么？</b>
    <p>关键词路把正确段落带进融合结果的第 4 名，重排后到了第 1。试着只保留前三条，看看它在哪一步留下来。</p>
    <div className={styles.row}>截取已保存的结果
      {[1,3,5].map(n => <button key={n} aria-pressed={limit === n} onClick={() => setLimit(n)}>前 {n} 条</button>)}
    </div>
    <div className={styles.columns}>
      {results.map((rows, i) => <div key={i}>
        <strong>{['纯向量','关键词 + 向量 · RRF 融合','融合后重排'][i]}</strong>
        {rows.slice(0,limit).map(text => <span key={text} data-match={text === target}>{text === target && <Check size={15}/>} {text}</span>)}
        <small>{rows.slice(0,limit).includes(target) ? '保留正确证据' : '没有正确证据'}</small>
      </div>)}
    </div>
    <p>45 篇站内文章 · 16 道可答题。前五命中数依次为 9、12、16，本地重排耗时中位数 906 ms。这次对照只裁剪各组已保存的前五条。kb-qa 的主流程没有执行融合或重排。</p>
  </div>
}

export function EvidenceLab() {
  const [keep, setKeep] = useState(5)
  return <div className={styles.record}>
    <b>Q06 灰度发布时，什么时候必须回滚？</b>
    <p>回答节选 “LCP P75 超过红线 20% [1]（LCP 红线为 ≤ 2.5s，按此口径即超过约 3.0s）[5]”</p>
    <div className={styles.row}>
      {[3,5].map(n => <button key={n} aria-pressed={keep === n} onClick={() => setKeep(n)}>只留前 {n} 条</button>)}
    </div>
    <p>[1] 超过红线 20% 要立即回滚。<br/><span style={{ textDecoration: keep === 3 ? 'line-through' : undefined }}>[5] 普通页面红线为 2.5s。</span></p>
    <strong role="status">{keep === 3 ? '回滚规则仍然命中，3.0s 缺少计算基准。' : '2.5s × 1.2 = 3.0s。还要说清这个基准适用于哪类页面。'}</strong>
    <p>kb-qa · Day 33 记录。这里保留历史回答，只裁剪证据。另一题 Q08 已找齐证据，生成却触发 length，排查时要看输出上限。</p>
  </div>
}
