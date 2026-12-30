import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, ChevronDown } from 'lucide-react'
import type { CompareCard, CompareEdit } from '../../../shared/ai/contracts'
import { destination, verified } from '../../lib/ai/compareLinks'
import type { useReadingIndex } from '../../lib/ai/readingIndex'
import s from './DecisionEvidence.module.css'

type Index = ReturnType<typeof useReadingIndex>
type Picks = CompareEdit['picks']

export function ComparisonEvidence({ card, index, disabled, retry }: {
  card: CompareCard; index: Index; disabled: boolean; retry: (value: CompareEdit) => void
}) {
  const [picks, setPicks] = useState<Picks>()
  if (index === undefined) return <small>正在核对原文…</small>
  if (!verified(card, index)) return <p role="status">原文或知识版本已变化，请刷新后重新比较。</p>
  const { groups } = card
  const changed = picks?.some((p, i) => p !== groups[i].selected)
  const count = groups.filter(g => g.selected).length
  let number = 0
  return <section aria-label="比较依据" className={s.record}>
    <div className={s.heading}><span>已核对 {count} / 2</span><strong>{count === 2 ? '逐项看原文' : '缺少的依据仍待核实'}</strong></div>
    {groups.map(({ label, selected, choices }, i) => {
      const id = picks ? picks[i] : selected
      const proof = choices.find(item => item.id === id)
      const prefix = !picks && selected ? '【' + ++number + '】' : ''
      return <div className={s.group} key={label}>
        {picks && choices.length > 0 && <label>{label}
          <select aria-label={label + '的依据'} value={id ?? ''} disabled={disabled} onChange={event => {
            const next: Picks = [...picks]
            next[i] = event.target.value || null
            setPicks(next)
          }}>
            <option value="">移除这项依据</option>
            {choices.map(item => <option key={item.id} value={item.id}>{item.heading}</option>)}
          </select>
        </label>}
        {proof ? <>
          <Link to={destination(proof)} className={s.source} state={{ fromChat: true }}>
            <span>{prefix}{picks ? proof.heading : label}</span><ArrowUpRight size={14} aria-hidden />
          </Link>
          {picks ? <p>{proof.quote}</p> : <details>
            <summary>展开原句 · {proof.heading} <ChevronDown size={14} aria-hidden /></summary>
            <p>{proof.quote}</p>
          </details>}
        </> : <small>{label} · {picks && choices.length ? '将不再判断这一项' : '没有选用原文'}</small>}
      </div>
    })}
    {groups.some(g => g.choices.length > 0) && <div className={s.actions}>
      {picks ? <>
        <button type="button" onClick={() => setPicks(undefined)}>取消调整</button>
        <button type="button" disabled={!changed || disabled} onClick={() => {
          setPicks(undefined)
          retry({ version: card.version, picks })
        }}>确认并重新比较</button>
      </> : <button type="button" disabled={disabled}
        onClick={() => setPicks([groups[0].selected, groups[1].selected])}>移除或替换依据</button>}
    </div>}
  </section>
}
