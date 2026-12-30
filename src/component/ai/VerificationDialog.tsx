import { useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { LikePair } from '../../../shared/ai/likeReview'
import { useReadingIndex } from '../../lib/ai/readingIndex'
import { AlbumChallenge, LikeExperiment } from './LikeExperiment'
import { ArrowLeft, RotateCcw, X } from 'lucide-react'
import { advance, compare, initialComparison, type Change, type Comparison } from '../../../shared/ai/experimentReview'
import ExperimentReview, { type ReviewOrigin } from './ExperimentReview'
import { verifications, type Verification } from '../../../shared/ai/activities'
import { probe } from '../../../shared/ai/agentLab'
import { RagExperiment } from '../../../shared/experiments/RagExperiment'
import s from './Verification.module.css'

function Timeout({ cancel, toggle }: { cancel: boolean; toggle: () => void }) {
  const { elapsed, result, canContinue } = probe({ ...verifications.timeout.fixed, cancel })
  return <div className={s.lab}>
    <label className={s.switch}>
      <input type="checkbox" checked={cancel} onChange={toggle} />
      用户在 100 ms 时取消
    </label>
    <div className={s.timeline}>
      <div data-first={cancel}>100 ms · {cancel ? '用户取消了任务' : '用户未取消'}</div>
      <div data-first={!cancel}>300 ms · {cancel ? '任务已结束' : '工具超时'}</div>
      <div>2,000 ms · 原定完成时间</div>
    </div>
    <div className={s.output} role="status">
      <strong>{result} · {elapsed} ms</strong>
      <div>{canContinue ? '允许继续。单个工具超时，任务仍有效。' : '不可继续。用户取消了整个任务。'}</div>
    </div>
    <small>只计算事件顺序，不调用真实工具或模型。</small>
  </div>
}

function LikeResult({ pair }: { pair: LikePair }) {
  const facts = compare(pair)
  return <div className={s.result}>
    <div>{pair.before} · {facts.before}</div>
    <div>{pair.current} · {facts.current}</div>
    <div>{facts.explanation}</div>
  </div>
}

type Session = {
  pair: Comparison; step: number; reset: number; reviewing: boolean
  receipt?: { prediction: string; result: string }; stale?: boolean
}

export default function VerificationDialog({ target, seed, origin, hasSelection, close }: {
  target: Verification; seed?: LikePair; origin?: ReviewOrigin; hasSelection: boolean; close: (reveal: boolean) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const index = useReadingIndex(!!seed)
  const context = seed && index?.anchors[target.path]?.includes(target.anchor) ? { version: index.version } : origin
  const [session, setSession] = useState<Session>(() => ({
    pair: seed ?? initialComparison(target), step: 0, reset: 0, reviewing: !!seed,
  }))
  const { pair, step, reviewing, receipt } = session
  const likes = 'events' in pair
  const changes = !reviewing && !receipt && (!likes || pair.before !== pair.current) && compare(pair).changes.join('、')
  // A run or a manual edit consumes this specific step, even if the values later change back.
  function apply(change: Change, prediction?: string) {
    setSession(current => {
      if (current.step !== step || (prediction && !current.reviewing)) return current
      const next = advance(current.pair, change)
      if (next === current.pair) return current
      return { pair: next, step: step + 1, reset: current.reset, reviewing: false,
        stale: current.reviewing && !prediction,
        receipt: prediction ? { prediction, result: compare(next).result } : undefined }
    })
  }
  const feedback = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (receipt) feedback.current?.focus()
  }, [receipt])
  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    el.querySelector<HTMLElement>('[aria-pressed="false"], input')?.focus({ preventScroll: true })
    return () => el.close()
  }, [])
  function exit(reveal = false) {
    if (!dialog.current?.open) return
    dialog.current.close()
    close(reveal)
  }
  return <dialog ref={dialog} aria-label={target.title} className={s.dialog} data-review={reviewing}
    onClick={e => e.stopPropagation()}
    onCancel={e => { e.preventDefault(); exit() }}
    onKeyDown={e => { if (e.key === 'Escape') e.stopPropagation() }}>
    <div className={s.top}>
      <span>本地模拟 · 独立副本</span>
      <button type="button" onClick={() => exit()} aria-label="关闭实验"><X size={18} /></button>
    </div>
    <div className={s.controls}>
      <h2>{target.title}</h2>
      <p>{target.instruction}</p>
      {likes ? <LikeExperiment pair={pair} toggle={() => apply(pair.id === 'counter' ? 'counterMode' : 'strategy')} />
        : pair.id === 'library' ? <RagExperiment key={session.reset} mode="verify" styles={s} value={{ ...verifications.library.fixed, ...pair.current }}
            change={next => {
              if (next.zero !== pair.current.zero) apply('zero')
              else if (next.k !== pair.current.k) apply('k')
              else if (next.omit !== pair.current.omit) apply('omit')
            }} />
        : <Timeout cancel={pair.current.cancel} toggle={() => apply('cancel')} />}
      {session.stale && <small className={s.notice}>参数已变，上次的对照和建议已失效。</small>}
      {receipt && <div ref={feedback} className={s.receipt} tabIndex={-1}>
        <strong>{receipt.prediction === receipt.result ? '预测正确' : '预测与结果不同'}</strong>
        <div>你的预测 · {receipt.prediction}</div><div>实际结果 · {receipt.result}</div>
        {likes && <LikeResult pair={pair} />}
      </div>}
      {receipt && pair.id === 'album' && <AlbumChallenge />}
      {changes && <small className={s.notice}>
        刚才的变化 · {changes}。{context && '可先预览对照，再决定是否发送。'}
      </small>}
      {!reviewing && <button type="button" className={s.ask} onClick={() => setSession(current =>
            ({ ...current, reviewing: true, stale: false, receipt: undefined }))}>
            {context ? '带着结果问' : '对比结果与本地讲解'}
          </button>}
    </div>
    {reviewing && <ExperimentReview key={step} step={step} pair={pair} origin={context} apply={apply}
      dismiss={() => setSession(current => ({ ...current, reviewing: false }))} />}
    <div className={s.actions}>
      <button type="button" onClick={() => setSession(current => ({
        pair: seed ?? initialComparison(target), step: current.step + 1, reset: current.reset + 1, reviewing: false,
      }))}><RotateCcw size={15} />复位</button>
      {'labAnchor' in target && !seed && !hasSelection && <Link to={target.path + '#' + target.labAnchor} replace>查看原文实验</Link>}
      <button type="button" onClick={() => exit(hasSelection)}><ArrowLeft size={15} />{hasSelection ? '回到原选区' : '返回原处'}</button>
    </div>
  </dialog>
}
