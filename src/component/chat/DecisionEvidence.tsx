import { useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, ChevronDown } from 'lucide-react'
import type { DecisionCard, DecisionRef } from '../../../shared/ai/contracts'
import { getArticle } from '../../content/catalog'
import { projectPath, site } from '../../content/projects'
import type { useReadingIndex } from '../../lib/ai/readingIndex'
import s from './DecisionEvidence.module.css'

type Props = {
  card: DecisionCard
  index: ReturnType<typeof useReadingIndex>
  disabled: boolean
  retry: (ref: DecisionRef) => void
}

function sourceTitle(path: string) {
  return path === '/projects/' ? '本站与阿橘 · 补查实验' : getArticle(path)?.title
}

function destination(id: DecisionRef['id'], path: string, anchor: string) {
  return id === 'site' ? '/inside/?item=bm25' : path + '#' + anchor
}

export function DecisionEvidence({ card, index, disabled, retry }: Props) {
  const [choice, setChoice] = useState<string>()
  const preview = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (choice !== undefined) preview.current?.scrollIntoView({ block: 'center', behavior: 'instant' })
  }, [choice])

  if (index === undefined) return <small>正在核对公开出处…</small>
  function valid(id: DecisionRef['id'], path: string, anchor: string) {
    if (id.startsWith('cross')) return path === '/projects/' && index?.anchors[path]?.includes(anchor)
    return getArticle(path)?.status === 'published' && (id === 'site'
      ? (anchor === 'rag' || anchor === 'bm25') : index?.anchors[path]?.includes(anchor))
  }
  const { id, kind, title, path, version, evidence } = card
  if (index?.version !== version || !evidence.every(item => valid(id, path, item.anchor))) {
    return <div role="status" className={s.record}>出处缺失或版本已变化，无法核对这条回答。请刷新后重新提问。</div>
  }
  const alternatives = card.alternatives.filter(item => valid(item.id, item.path, item.preview.anchor))
  const picked = alternatives.find(item => item.id === choice)
  return <section className={s.record} aria-label="工程依据">
    <div className={s.heading}><span>{kind}</span><strong>{title}</strong></div>
    <Link className={s.source} to={destination(id, path, evidence[0].anchor)}>
      {id === 'site' ? '本站幕后 · 用中文问代码怎么找段落' : sourceTitle(path)}<ArrowUpRight size={15} />
    </Link>
    {id === 'site' && <Link className={s.source} to={projectPath(site.id)}>{site.title} · 项目资料<ArrowUpRight size={15} /></Link>}
    <div className={s.actions}>
      <details>
        <summary>核对依据 · {evidence.length} 项 <ChevronDown size={15} /></summary>
        {evidence.map(item => <div className={s.proof} key={item.label}>
          <Link to={destination(id, path, item.anchor)}>{item.label} <ArrowUpRight size={13} /></Link>
          <div>{item.quote}</div>
        </div>)}
      </details>
      {alternatives.length > 0 && choice === undefined &&
        <button disabled={disabled} onClick={() => setChoice('')}>这条出处不对</button>}
    </div>
    {choice !== undefined && <div className={s.change} ref={preview}>
      <label>重新选择出处
        <select value={choice} disabled={disabled} onChange={event => setChoice(event.target.value)}>
          <option disabled value="">选择一份公开记录</option>
          {alternatives.map(item => <option key={item.id} value={item.id}>{item.kind} · {item.title}</option>)}
        </select>
      </label>
      {picked && <div className={s.proof}>
        <Link to={destination(picked.id, picked.path, picked.preview.anchor)}>
          {picked.id === 'site' ? '本站幕后 · 知识检索' : sourceTitle(picked.path)}<ArrowUpRight size={14} />
        </Link>
        <div>{picked.preview.quote}</div>
      </div>}
      <div className={s.buttons}>
        <button onClick={() => setChoice(undefined)}>取消</button>
        <button disabled={!picked || disabled} onClick={() => {
          if (!picked || disabled) return
          setChoice(undefined)
          retry({ id: picked.id, version })
        }}>确认并重新回答</button>
      </div>
    </div>}
  </section>
}
