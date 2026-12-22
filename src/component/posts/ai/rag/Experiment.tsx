import { useState } from 'react'
import { Check, RotateCcw } from 'lucide-react'
import type { RagNode } from '../../../../../shared/ai/rag'
import { defaults, replay, type Experiment } from '../../../../../shared/ai/ragLab'
import styles from '../../../panorama/Panorama.module.css'
import { RagExperiment } from '../../../../../shared/experiments/RagExperiment'
import NodeDemo from './NodeDemo'

type Props = { node: RagNode; technical: boolean; step: number; value: Experiment; change: (next: Experiment) => void }

export default function Lab({ node, technical, step, value, change }: Props) {
  const { id } = node
  const numbering = id === 'citation' || (id === 'retrieve' && technical && node.steps[step].label === '映射来源') || id === 'number'
  if (numbering || ['check','retrieve','filter','context','coverage','generate'].includes(id)) {
    const mode = numbering ? 'number' : id === 'check' || id === 'generate' ? id : 'retrieve'
    return <RagExperiment mode={mode} styles={styles} technical={technical} value={value} change={change}/>
  }
  if (['request','encode','validate','stream','progress','capture','diagnose','metrics'].includes(id)) return <NodeDemo id={id} value={value}/>
  if (['parse','chunk','embed','store','schema'].includes(id)) {
    const { paragraphs } = replay(value)
    return <div className={styles.lab}>
      <div className={styles.row}><b>分段示意</b>
        <button aria-pressed={!value.grouped} onClick={() => change({ ...value, grouped: false })}>按天</button>
        <button aria-pressed={value.grouped} onClick={() => change({ ...value, grouped: true })}>按栏目</button>
        <button aria-label="重置图书馆实验" onClick={() => change(defaults)}><RotateCcw size={14}/></button>
      </div>
      <div className={styles.hits}>{paragraphs.map(item => <span key={item}>{item}</span>)}</div>
      <small>{paragraphs.length} 个片段 → {paragraphs.length} 条向量。项目按 token 预算切分。</small>
    </div>
  }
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
    {/* Environment of the frozen T03 run in scripts/rag-lab/results/run.json, separate from the library demo. */}
    <small>本地评测 · <time dateTime="2026-12-07T18:03:14.868Z">2026-12-07 UTC</time> · ONNX · bge-small-zh-v1.5 / bge-reranker-base</small>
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
    <p>这次评测用的是当时收录的 45 篇站内文章，共 16 道题。三种方法的前五命中数依次为 9、12、16，本地重排用时中位数为 906 ms。切换条数时，页面只裁剪已经保存的前五条。</p>
    <p><strong>换一份资料，重排也可能把正确段落往后推。</strong> 在 kb-qa 的单文档实验里，有一道题问线上错误的上报比例。写着平时和大促两种采样率的段落，向量检索排第 3，融合后排第 1。把同一批候选交给重排模型，它掉到了第 4。</p>
    <p>如果只看前五条，这三次都找齐了证据。只发前三条，重排后恰好丢了最需要的那段。所以要先问一句，模型最后能读到几条？两次实验用的资料和题目不同，命中数要分开看。</p>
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
