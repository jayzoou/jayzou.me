import { askPath } from '../../lib/pageRoutes'
import './StudyProgress.css'
import { studyKeyFor, studyPath } from '../../../shared/ai/chapters'
import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { isPrivateChat } from '../../lib/ai/chatPrivacy'
import { stepsFor } from '../../lib/ai/learning'
import { ReadingIndex } from '../../lib/ai/readingIndex'
import { nextStep, useStudy } from '../../lib/ai/useStudy'
import { articleHeadingsContext } from '../articleHeadingsContext'

export default function StudyProgress({ path, footer }: { path: string; footer?: boolean }) {
  const [privateMode] = useState(isPrivateChat)
  const { progress, save, complete, volatile } = useStudy(privateMode)
  const { activeId } = useContext(articleHeadingsContext)
  const index = useContext(ReadingIndex)
  const state: unknown = useLocation().state
  const tracked = !!state && typeof state === 'object' && 'study' in state && state.study === true
  const hash = useLocation().hash.slice(1)
  const key = studyKeyFor(path, activeId || hash)
  const step = progress && stepsFor(progress.plan).find(s => s.article.path === key || s.article.path === path)
  const done = progress?.done.includes(step?.article.path ?? key)
  const anchor = index?.anchors[path + '/']?.includes(activeId) ? activeId : undefined
  const card = useRef<HTMLElement>(null)
  const visible = !!step
  useLayoutEffect(() => {
    // A lazy progress card above the title can push a deep link into the previous section.
    if (!visible || footer || !tracked || !hash || !card.current) return
    const heading = document.getElementById(hash)
    if (!heading || !heading.matches('main :is(h2, h3)')) return
    const offset = heading.getBoundingClientRect().top - parseFloat(getComputedStyle(heading).scrollMarginTop)
    const style = getComputedStyle(card.current)
    const inserted = card.current.offsetHeight + parseFloat(style.marginTop) + parseFloat(style.marginBottom)
    if (offset > 1 && offset <= inserted + 1) heading.scrollIntoView({ behavior: 'instant' })
  }, [visible, footer, tracked, hash])
  // Only a reader who started the route and followed a step link opts into chapter tracking.
  useEffect(() => {
    if (footer || !tracked || !progress || !step || done || !anchor || !index) return
    if (progress.bookmark?.path === path + '/' && progress.bookmark.anchor === anchor && progress.bookmark.version === index.version) return
    const timer = window.setTimeout(() => save({ ...progress, bookmark: { path: path + '/', anchor, version: index.version } }), 600)
    return () => clearTimeout(timer)
  }, [anchor, done, footer, index, path, progress, save, step, tracked])
  if (!progress || !step) return null
  const next = nextStep(progress.plan, progress)
  return <aside ref={card} className="study-progress" aria-label={footer ? '本步复盘' : '学习进度'} data-knowledge-exclude="">
    <span>{done ? '已完成' : step.relation} · {step.task}</span>
    <div>
      <button type="button" onClick={() => complete(step.article.path)}>{done ? '撤销完成' : '完成本步'}</button>
      {done && next && <Link to={studyPath(next.article.path) + '/' + (next.anchor && index?.anchors[studyPath(next.article.path) + '/']?.includes(next.anchor) ? '#' + next.anchor : '')}
        state={{ study: true }}>下一步 · {next.article.title} →</Link>}
      <Link to={askPath} state={{ showStudy: true }}>回到学习路线</Link>
      {volatile && <small>仅在当前页面会话记忆</small>}
    </div>
  </aside>
}
