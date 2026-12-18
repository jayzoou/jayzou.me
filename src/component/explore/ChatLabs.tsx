import { example, type Shared } from '../../lib/explore/share'
import ShareLink from './ShareLink'
import { useState } from 'react'
import { getArticle } from '../../content/catalog'
import { qualifies, sourceLimit, threshold, weights } from '../../../shared/ai/ranking'
import { chatStepLimit, type Ranking, type TraceEvent } from '../../../shared/ai/trace'
import { tools } from './toolLabels'
import type { ToolEvent } from '../../lib/ai/toolTrace'
import styles from './Explore.module.css'

export type Search = Extract<TraceEvent, { stage: 'search' }>
type Candidate = Ranking['candidates'][number]
export function RankingLab({ search, seed }: { search?: Search; seed?: Shared<'rag'> }) {
  const [limit, setLimit] = useState(seed?.limit ?? sourceLimit)
  const [minimum, setMinimum] = useState(seed?.minimum ?? 2)
  const ranking = search?.ranking ?? seed?.ranking ?? example
  const { candidates, groups, required, matched, scanned } = ranking
  const best = candidates[0]?.score ?? 0
  const cutoff = ranking.cutoff ?? threshold(best)
  const original = search?.paths ?? candidates.filter(item => qualifies(item, cutoff)).slice(0, sourceLimit).map(item => item.path)
  const eligible = (item: Candidate) => qualifies(item, cutoff) && item.score >= minimum
  const selected = candidates.filter(eligible).slice(0, limit)
  return <section className={styles.lab} aria-label="RAG 检索实验">
    <strong>{seed?.ranking ? '分享的检索副本 · 本地试算' : search ? '本次检索 · 本地试算' : '本地样本 · 关键词检索'}</strong>
    {ranking.algorithm === 'bm25' ? <p>章节 BM25 · {groups} 个检索词，至少命中 {required} 个。扫描 {scanned} 篇，得到 {matched} 篇候选。</p>
      : <p>{groups} 组关键词中有 {required} 组必须命中，同义词任一匹配即可。扫描 {scanned} 篇，得到 {matched} 篇候选。</p>}
    {!matched ? <p>{ranking.algorithm ? '没有足够的章节证据。' : required ? '没有文章满足全部必选组。可以在「问阿橘」减少限定词后重试。' : '没有可检索的关键词，试试「闭包」。'}</p> : <>
      {ranking.algorithm === 'bm25' ? <>
        <small>正文按词频、稀有度和片段长度计分，标题、摘要、节标题和已登记的实验词加权。再按词覆盖率和段落类型调整，取每篇最高分片段。显示的各项已缩放取整。</small>
        <p>通过初筛后，保留最高分的 52% 及以上，本次为 {cutoff} 分。</p>
      </> : <>
      <small>每组在各字段最多计分一次。标题 ×{weights.title}、摘要 ×{weights.description}，再取章节标题 ×{weights.heading} 与正文 ×{weights.body} 合计最高的一节。</small>
      <p>基础门槛为最高分的 1/8，最低 2 分，本次为 {cutoff} 分。首篇标题命中时，同分类文章达到 2 分也可入选。</p>
      </>}
      <label className={styles.range}>保留上限<input type="range" min="1" max={sourceLimit} value={limit}
        onChange={e => setLimit(e.target.valueAsNumber)} /><span>{limit} 篇</span></label>
      <label className={styles.range}>追加最低分<input type="range" min="2" max={Math.max(3, best + 1)} value={minimum}
        onChange={e => setMinimum(e.target.valueAsNumber)} /><span>{minimum} 分</span></label>
      <div className={styles.row}><strong aria-live="polite">原版 {original.length} 篇 → 试算 {selected.length} 篇</strong>
        <button type="button" onClick={() => { setLimit(sourceLimit); setMinimum(2) }}>恢复原版</button></div>
      {candidates.map(item => {
        const kept = selected.includes(item)
        const reason = !qualifies(item, cutoff) ? '低于门槛' : item.score < minimum ? '低于追加分数'
          : !kept ? '超出上限' : item.score < cutoff ? '同类入选' : '入选'
        return <div className={styles.candidate} key={item.path} data-kept={kept}>
          <div className={styles.row}><strong>{getArticle(item.path)?.title ?? item.path}</strong><span>{item.score} 分</span></div>
          <meter min={0} max={best || 1} value={item.score} aria-label="加权得分" />
          <small>标题 {item.title} + 摘要 {item.description} + 节标题 {item.heading} + 正文 {item.body}</small>
          <div>{item.section ? '第 ' + item.section + ' 节 · ' : ''}{original.includes(item.path) ? '原版入选' : '原版未选'} → {reason}</div>
        </div>
      })}
      {matched > candidates.length && <small>仅展示前六名与实际入选项。试算只收紧条件。</small>}
    </>}
    <p>试算不会改变原回复或重新请求模型。</p>
    <ShareLink data={{ kind: 'rag', limit, minimum, ranking: search?.ranking ?? seed?.ranking }} />
  </section>
}

export function AgentLab({ call, seed }: { call?: ToolEvent; seed?: Shared<'agent'> }) {
  const [mode, setMode] = useState<Shared<'agent'>['mode']>(seed?.mode ?? '成功')
  const [step, setStep] = useState(seed?.step ?? 1)
  const [cursor, setCursor] = useState(seed?.cursor ?? 0)
  const name = call?.name ?? seed?.name ?? 'recommendArticles'
  const [label, field, card] = tools[name]
  const path = ['模型提出调用 ' + name]
  if (step >= chatStepLimit) path[0] = '最后一步禁用工具，模型只能直接回答。'
  else if (name === 'unknown') path.push('未登记工具，无法分派给站内执行器。')
  else if (mode === '参数错误') path.push('输入不符合 ' + field + ' 的约定，无法执行工具。')
  else {
    path.push('输入符合约定，分派到「' + label + '」工具。')
    if (mode === '执行失败') path.push('执行失败，没有可展示的成功结果。')
    else path.push('结果通过格式校验，可展示' + card + '。', '将工具结果交给第 ' + (step + 1) + ' 步模型，' +
      (step + 1 === chatStepLimit || name === 'exploreSite' ? '这一步禁用工具。' : '模型可继续调用工具或直接回答。'))
  }
  const last = cursor >= path.length - 1
  return <section className={styles.lab} aria-label="Agent 工具实验">
    <strong>本地模拟 · {label}</strong>
    <p>{name} · {field}</p>
    <small>助手实时模型最多 {chatStepLimit} 步，工具串行执行。这里仅推演分支，不执行工具或发送请求。</small>
    <label className={styles.range}>起始步骤<input type="range" min="1" max={chatStepLimit} value={step}
      onChange={e => { setStep(e.target.valueAsNumber); setCursor(0) }} /><span>{step} / {chatStepLimit}</span></label>
    <div className={styles.suggestions}>{(['成功', '参数错误', '执行失败'] as const).map(value =>
      <button type="button" key={value} disabled={step === chatStepLimit || name === 'unknown'} aria-pressed={mode === value}
        onClick={() => { setMode(value); setCursor(0) }}>{value}</button>)}</div>
    <div className={styles.readout} aria-live="polite">{path.slice(0, cursor + 1).map((line, index) =>
      <p key={line}>{index + 1}. {line}</p>)}</div>
    <button type="button" onClick={() => setCursor(last ? 0 : cursor + 1)} disabled={path.length === 1}>
      {last ? '重新推演' : '下一步 →'}</button>
    <ShareLink data={{ kind: 'agent', step, mode, cursor, name }} />
  </section>
}
