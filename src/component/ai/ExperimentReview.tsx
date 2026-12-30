import { useLayoutEffect, useRef, useState } from 'react'
import { verifications } from '../../../shared/ai/activities'
import { likePredictions } from '../../../shared/ai/likeReview'
import { compare, fromStart, localReview, outcomes, reviewPath, reviewResponse,
  type Change, type Comparison, type ReviewRequest, type ReviewResponse } from '../../../shared/ai/experimentReview'
import { aiRequestOptions, apiUrl } from '../../lib/ai/client'
import LibraryAgent from './LibraryAgent'
import s from './Verification.module.css'

export type ReviewOrigin = Pick<ReviewRequest, 'originalQuestion' | 'version'>

type Props = {
  pair: Comparison
  step: number
  origin?: ReviewOrigin
  apply: (key: Change, prediction: string) => void
  dismiss: () => void
}

export default function ExperimentReview({ pair, step, origin, apply, dismiss }: Props) {
  const [initial, setInitial] = useState(false)
  const [draft, setDraft] = useState('')
  const [waiting, setWaiting] = useState(false)
  const [reply, setReply] = useState<ReviewResponse>()
  const [notice, setNotice] = useState('')
  const [prediction, setPrediction] = useState('')
  const pending = useRef<AbortController | null>(null)
  const panel = useRef<HTMLElement>(null)
  const comparison = initial ? fromStart(pair) : pair
  const likes = 'events' in pair
  const facts = compare(comparison)
  const proposed = facts.options.find(option => option.change === reply?.advice.change)
  const revision = verifications[pair.id].revision

  useLayoutEffect(() => () => pending.current?.abort(), [])
  useLayoutEffect(() => {
    panel.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }, [reply, waiting, notice])

  function clear(message = '') {
    pending.current?.abort()
    pending.current = null
    setWaiting(false)
    setReply(undefined)
    setPrediction('')
    setNotice(message)
  }

  async function send() {
    const question = draft.trim()
    if (!origin || !question || pending.current || reply) return
    const controller = new AbortController()
    pending.current = controller
    setWaiting(true)
    setNotice('')
    try {
      const input: ReviewRequest = { ...(likes ? { version: origin.version } : origin), revision, comparison, question }
      const response = await fetch(apiUrl(reviewPath), {
        method: 'POST', ...aiRequestOptions(), signal: controller.signal, body: JSON.stringify(input),
      })
      if (!response.ok) {
        if (response.status === 409 || response.status === 400) {
          if (!controller.signal.aborted) setNotice('无法核对实验版本或参数，请刷新后重新打开。')
          return
        }
        throw new Error('Review unavailable')
      }
      const result = reviewResponse.safeParse(await response.json())
      if (controller.signal.aborted) return
      const next = result.data
      if (!next || next.id !== pair.id || next.version !== origin.version || next.revision !== revision ||
        next.before !== facts.before || next.current !== facts.current || next.explanation !== facts.explanation ||
        !facts.options.some(option => option.change === next.advice.change)) {
        setNotice('建议与当前实验不匹配，已忽略。')
        return
      }
      setReply(next)
    } catch {
      if (!controller.signal.aborted) setNotice('暂时无法收到回答，可以查看本地解释。')
    } finally {
      if (pending.current === controller) {
        pending.current = null
        setWaiting(false)
      }
    }
  }

  return <section ref={panel} className={s.review} aria-label="实验对照">
    <div className={s.top}>
      <strong>对比结果</strong>
      <button type="button" onClick={dismiss}>收起对照</button>
    </div>
    {!likes && <div className={s.row}>
      {['上次', '初始'].map(label => <button key={label} type="button" aria-pressed={initial === (label === '初始')}
        onClick={() => {
          if (initial === (label === '初始')) return
          clear()
          setInitial(label === '初始')
        }}>与{label}对比</button>)}
    </div>}
    <dl className={s.diff}>
      <dt>变化</dt><dd>{facts.changes.join('，') || '参数相同'}</dd>
      <dt>不变</dt><dd>{facts.fixed.join('，')}</dd>
      <dt>{initial || (likes && pair.before === pair.current) ? '初始' : '上次'}</dt><dd>{facts.before}</dd>
      <dt>当前</dt><dd>{facts.current}</dd>
    </dl>
    {comparison.id === 'library' && !waiting && <LibraryAgent key={String(initial) + reply?.source}
      input={comparison.current} revision={step} suggestion={reply?.source === 'model' ? proposed?.change : undefined} />}
    {notice && <div role="alert">{notice}</div>}
    {!reply && !waiting && <>
      {origin ? <form className={s.form} onSubmit={event => { event.preventDefault(); void send() }}>
        {!likes && <div className={s.original}>原问题 · {origin.originalQuestion}</div>}
        <small>{likes ? '只发送这次追问、实验标识与版本、写法和操作顺序。赞数由服务端重算。'
          : '确认后仅发送原问题、追问、实验标识与版本、两组参数。关闭实验即清除本次追问。'}</small>
        <input aria-label="追问实验结果" placeholder={likes ? '这次的赞为什么这样变？' : pair.id === 'library' ? '为什么没了？' : '怎么 100 ms 就停了？'}
          value={draft} maxLength={600} onChange={event => setDraft(event.target.value)} />
        <button type="submit" className={s.primary} disabled={!draft.trim()}>确认发送</button>
      </form> : <small>从文章直接打开，仅在本地计算，不发送任何问题。</small>}
      <button type="button" onClick={() => {
        setNotice('')
        setReply(localReview(comparison, origin?.version ?? '', facts))
      }}>查看本地解释</button>
    </>}
    {waiting && <div className={s.top}>正在核对两次结果…
      <button type="button" onClick={() => clear('已停止追问。')}>停止追问</button>
    </div>}
    {reply && proposed && <>
      {reply.source === 'model' && draft.trim() && <div className={s.original}>追问 · {draft.trim()}</div>}
      <div className={s.explanation}>{reply.explanation}</div>
      <div className={s.proposal}>
        <strong>{reply.source === 'model' ? '阿橘建议' : '本地建议'} · {proposed.label}</strong>
        <span>{reply.advice.hint}</span>
        <label>先预测，再运行
          <select value={prediction} aria-label="预测结果" onChange={e => setPrediction(e.target.value)}>
            <option value="" disabled>选择你的预测</option>
            {(likes ? likePredictions(pair) : outcomes[pair.id]).map(label => <option key={label}>{label}</option>)}
          </select>
        </label>
        <div className={s.buttons}>
          <button type="button" onClick={() => clear('已取消建议，参数保持不变。')}>取消建议</button>
          <button type="button" className={s.primary} disabled={!prediction}
            onClick={() => apply(proposed.change, prediction)}>确认运行</button>
        </div>
      </div>
    </>}
  </section>
}
