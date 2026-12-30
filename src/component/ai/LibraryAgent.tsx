import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { confirmTrial, describeStep, observeLibrary, startTrial, stopTrial, verificationLimits, type Library, type Trial } from '../../../shared/ai/libraryAgent'
import type { Change } from '../../../shared/ai/experimentReview'
import s from './Verification.module.css'

export default function LibraryAgent({ input, revision, suggestion }: {
  input: Library; revision: number; suggestion?: Change
}) {
  const [trial, setTrial] = useState<Trial>()
  const panel = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!trial || trial.stop) return
    const timer = window.setTimeout(() => setTrial(current => current?.task === trial.task
      ? stopTrial(current, '验证超时，请重新开始。') : current), Math.max(0, trial.expires - performance.now()))
    return () => window.clearTimeout(timer)
  }, [trial])
  useLayoutEffect(() => {
    if (trial) panel.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }, [trial])
  const pending = trial?.pending
  const facts = observeLibrary(input)
  if (facts.supported) return null
  function end(reason: string) {
    setTrial(current => current && current.pending === pending ? stopTrial(current, reason) : current)
  }
  function begin() {
    setTrial(startTrial(input, crypto.randomUUID(), revision, performance.now(), suggestion))
  }
  return <section ref={panel} className={s.agent} aria-label="分步验证">
    <strong>在新副本里核对引用</strong>
    <small>{verificationLimits.milliseconds / 60000} 分钟内最多改 {verificationLimits.steps} 项，逐步确认。新增模型调用 {verificationLimits.calls} 次，费用 {verificationLimits.microCny / 1e6} 元。上面的实验保持不变。</small>
    {!trial ? <button type="button" onClick={begin}>{suggestion ? '用这条建议分步验证' : '让阿橘分步验证'}</button> : <>
      <p>起点 · K = {input.k} · {facts.summary}</p>
      {trial.receipts.map(r => <div key={r.step} className={s.log}>
        <strong>第 {r.step} 步回执 · {describeStep(r)}</strong>
        <div>{r.observation.summary}</div>
        {r.observation.hits.map(hit => <small key={hit.n}>[{hit.n}] {hit.content}</small>)}
      </div>)}
      {pending && <>
        <strong>第 {pending.step} 步建议 · {pending.source}</strong>
        <div>{describeStep(pending)}</div>
        <div className={s.row}>
          <button type="button" className={s.primary} onClick={() => {
            const now = performance.now()
            setTrial(current => current && confirmTrial(current, pending, now))
          }}>确认第 {pending.step} 步</button>
          <button type="button" onClick={() => end('已拒绝，未执行这一步。')}>拒绝这一步</button>
          <button type="button" onClick={() => end('已取消验证。')}>取消验证</button>
        </div>
      </>}
      {trial.stop && <><div role="status">{trial.stop}</div>
        <button type="button" onClick={() => setTrial(undefined)}>清除回执</button></>}
    </>}
  </section>
}
