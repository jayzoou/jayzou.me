import { lazy, Suspense, useCallback, useContext, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowUpRight, FlaskConical } from 'lucide-react'
import { verifications, type Verification } from '../../../shared/ai/activities'
import type { LikePair } from '../../../shared/ai/likeReview'
import type { VerificationRef, SourceReference } from '../../../shared/ai/contracts'
import { ReadingIndex, type useReadingIndex } from '../../lib/ai/readingIndex'
import { getArticle } from '../../content/catalog'
import s from './Verification.module.css'

const Simulation = lazy(() => import('./VerificationDialog'))
type Options = { originalQuestion?: string; auto?: boolean; returnToText?: () => void; sampling?: boolean }

export function ExperimentButton({ target, auto, returnToText, sampling, compact, originalQuestion, version, seed }: Options & {
  target: Verification; compact?: boolean; version?: string; seed?: LikePair
}) {
  const location = useLocation()
  const navigate = useNavigate()
  const owner = useId()
  const opener = useRef<HTMLButtonElement>(null)
  const [ticket, setTicket] = useState<string>()
  const opened = ticket && location.state?.verification === ticket
  const pending = useRef(false)
  const open = useCallback(() => {
    if (pending.current) return
    pending.current = true
    // The history entry has no prompt, experiment state or URL parameters. Only this mounted button owns it.
    const id = location.key + ':' + owner
    setTicket(id)
    void navigate({ pathname: location.pathname, search: location.search, hash: location.hash },
      { state: { ...location.state, verification: id }, preventScrollReset: true })
  }, [location, navigate, owner])
  useEffect(() => {
    if (auto && !ticket) open()
    if (opened) pending.current = false
  }, [auto, ticket, open, opened])
  const back = useRef(false)
  useEffect(() => {
    if (!opened && back.current) {
      back.current = false
      returnToText?.()
    }
  }, [opened, returnToText])
  return <div className={s.card} data-verification={target.id} data-knowledge-exclude="">
    <button type="button" className={s.launch} ref={opener} onClick={open}>
      <FlaskConical size={16} aria-hidden />{seed ? '带着结果问阿橘' : (compact ? '' : '带我验证 · ') + target.title}<ArrowUpRight size={15} aria-hidden />
    </button>
    {seed && <div className={s.hint}>保留这次操作，换一种写法重放。先看对照，再决定是否提问。</div>}
    {!compact && !seed && <div className={s.hint}>
      {sampling && target.id === 'library' && '采样题用错了条件。这里换成编号错位。'}{target.instruction}
    </div>}
    {opened && createPortal(<Suspense fallback={<div className={s.loading} role="status">正在打开本地模拟…</div>}>
      <Simulation target={target} seed={seed} origin={originalQuestion && version ? { originalQuestion, version } : undefined}
        hasSelection={!!returnToText} close={reveal => {
        back.current = reveal
        opener.current?.focus({ preventScroll: true })
        void navigate(-1)
      }} />
    </Suspense>, document.body)}
  </div>
}

export function VerificationCard({ reference, index, source, ...options }: Options & {
  reference: VerificationRef; source?: SourceReference; index?: ReturnType<typeof useReadingIndex>
}) {
  const current = useContext(ReadingIndex)
  const catalog = index === undefined ? current : index
  const target = Object.values(verifications).find(item => item.id === reference.id)
  if (!target || getArticle(target.path)?.status !== 'published') {
    if (options.returnToText) return <button type="button" onClick={options.returnToText}>实验已下线，回到原选区</button>
    if (source && getArticle(source.path)?.status === 'published') {
      const hash = catalog?.anchors[source.path]?.includes(source.anchor) ? '#' + source.anchor : ''
      return <Link to={source.path + hash}>实验已下线，查看原文</Link>
    }
    return <Link to="/posts/">实验已下线，浏览已发布文章</Link>
  }
  if (catalog === undefined) return <small>正在核对实验版本…</small>
  const anchored = catalog?.anchors[target.path]?.includes(target.anchor)
  if (!anchored || reference.revision !== target.revision || reference.version !== catalog?.version) {
    return <Link to={target.path + (anchored ? '#' + target.anchor : '')}>实验版本已变化，查看教程原文</Link>
  }
  return <ExperimentButton target={target} version={reference.version} {...options} />
}
