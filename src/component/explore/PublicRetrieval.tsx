import { useState } from 'react'
import { publicCases, type PublicCase } from '../../lib/explore/share'
import archive from '../../lib/ai/retrievalExamples.json'
import ShareLink from './ShareLink'
import ui from './Retrieval.module.css'

const { records, locations, pool, input, manifest, rrf } = archive
const names = { binary: '找同价首项', attention: '遮住后文', cat: '换坐垫', restore: '独立练习' }
const lessons = {
  binary: '向量检索找到了依据。融合后排第三，前两段读不到。重排把它提到第二，刚好进入输入。',
  attention: '原文有依据，但两路候选都缺这一段。融合和重排只能整理已有片段，补不回缺的原文。',
  cat: '融合把依据排在第二，重排反而降到第四。同一份输入预算下，这次重排丢了依据。',
  restore: '融合后排第五，重排后降到第六。两次都被前两段的上限截掉了。',
}
const labels = { bm25: 'BM25 关键词', vector: '向量检索', rrf: 'RRF 融合', rerank: '融合后重排' }
type Mode = keyof typeof labels
const modes: Mode[] = ['bm25', 'vector', 'rrf', 'rerank']
const reasons = ['两路都没有召回', '融合时被移出候选', '超过输入上限']
const lookup = (id: string) => locations[id as keyof typeof locations]

function RecordView({ sample }: { sample: PublicCase }) {
  const [mode, inspect] = useState<Mode>('rrf')
  const [reason, choose] = useState('')
  const [pick, select] = useState('')
  const [checked, check] = useState(false)
  const task = records[sample]
  const proof = lookup(task.proof)
  const quiz = sample === 'restore'
  const blind = quiz && !checked
  const answer = task.rrf.indexOf(task.proof) + 1
  const correct = reason === reasons[2] && Number(pick) === answer
  return <>
    <h4>{task.question}</h4>
    <p>每路最多 {pool} 段，模拟回答只读前 {input} 段。没有生成新回复。</p>
    {blind ? <p>找出讲「{task.quote}」的原文。沿向量检索和融合这条路径，它在哪一步丢失？</p>
      : <a className={ui.target} href={proof.path + '#' + proof.anchor} target="_blank" rel="noopener noreferrer">
        核对原句 ·「{task.quote}」↗
      </a>}
    <div className={ui.ranks} aria-label="各路检索排名" role="group">
      {modes.map(m => {
        const ids: string[] = task[m]
        const rank = ids.indexOf(task.proof) + 1
        return <button type="button" key={m} aria-pressed={mode === m} onClick={() => inspect(m)}>
          <span>{labels[m]}</span>
          {blind ? <span>{task[m].length} 段</span>
            : <><b>{rank ? '第 ' + rank + ' 名' : '未召回'}</b>
              <span data-pass={rank > 0 && rank <= input}>{!rank ? '缺候选' : rank <= input ? '进入输入' : '被截断'}</span></>}
        </button>
      })}
    </div>
    {!blind && <p className={ui.lesson}>{lessons[sample]}</p>}
    <div className={ui.list} role="region" aria-label={labels[mode] + '候选'}>
      <small>{labels[mode]} · 按原记录排序</small>
      {!task[mode].length && <p>这一路没有返回候选片段。</p>}
      {task[mode].map((id, i) => {
        const item = lookup(id)
        return <div key={id} data-proof={!blind && id === task.proof}>
          <a href={item.path + '#' + item.anchor} target="_blank" rel="noopener noreferrer">
            {i + 1}. {item.heading} ↗
          </a>
          <small>{i < input ? '输入' : '截断'} · {id.slice(0, 8)}{!blind && id === task.proof && ' · 目标原句'}</small>
          <p>{item.excerpt}</p>
        </div>
      })}
    </div>
    {quiz && <form className={ui.quiz} onSubmit={e => { e.preventDefault(); check(true) }}>
      <label>丢失环节<select value={reason} onChange={e => { choose(e.target.value); check(false) }}>
        <option value="">请选择环节</option>{reasons.map(r => <option key={r}>{r}</option>)}
      </select></label>
      <label>对应的融合记录<select value={pick} onChange={e => { select(e.target.value); check(false) }}>
        <option value="">请选择候选</option><option value="0">不在融合候选中</option>
        {task.rrf.map((id, i) => <option key={id} value={i + 1}>第 {i + 1} 名 · {id.slice(0, 8)}</option>)}
      </select></label>
      <button type="submit" disabled={!reason || !pick}>核对判断</button>
      {checked && <p role="status">{correct ? '判断正确。' : '再核对一下。'}依据在融合第 {answer} 名，超出前 {input} 段。看过解析后的再答只作练习。</p>}
    </form>}
    <details>
      <summary>排名从哪里来</summary>
      <p>同一问题、知识快照 {manifest.version}。每段上限 {manifest.passagePolicy.size} 字符，重叠 {manifest.passagePolicy.overlap}。同一篇文章可有多个片段。</p>
      <p>向量模型 {manifest.model}。RRF 只用名次，每路按 1 / ({rrf} + 名次) 累加，没出现就不加分。取前 {pool} 段交给 {archive.reranker} 重排。</p>
      <p>记录只有候选顺序，没有各路原始分数。上方摘录来自当时的快照，链接打开当前原文。是否命中按目标原句核对，不能由此判断生成质量。</p>
    </details>
    <ShareLink data={{ kind: 'rag', sample }} label="分享公开样例" />
  </>
}

export default function PublicRetrieval({ initial }: { initial?: PublicCase }) {
  const [sample, choose] = useState<PublicCase>(initial ?? 'binary')
  return <section className={ui.archive} aria-label="公开检索对照">
    <div className={ui.choices}>{publicCases.map(id =>
      <button type="button" key={id} aria-pressed={id === sample} onClick={() => choose(id)}>{names[id]}</button>)}</div>
    <RecordView key={sample} sample={sample} />
  </section>
}
