import { ArrowUpToLine } from 'lucide-react'
import { articleHeadingsContext } from '../articleHeadingsContext'
import Button from '../ui/Button'
import { ExploreEntry } from '../../lib/explore/entry'
import { lazy, Suspense, useContext, useEffect, useId, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import TableOfContents from '../TableOfContents'
import type { Insight } from '../../../shared/ai/contracts'

const ArticleInsight = lazy(() => import('./ArticleInsight'))
function BackToTop() {
  const { showTop } = useContext(articleHeadingsContext)
  if (!showTop) return null
  return <button type="button" className="back-to-top" aria-label="返回顶部" title="返回顶部" onClick={() => {
    window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
    const title = document.querySelector<HTMLElement>('main h1')
    if (title) { title.tabIndex = -1; title.focus({ preventScroll: true }) }
  }}><ArrowUpToLine size={18} aria-hidden /></button>
}

const ArticleAssistant = () => {
  const { pathname } = useLocation()
  const inspect = useContext(ExploreEntry)
  const panelId = useId()
  const actions = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [stuck, setStuck] = useState(false)
  const [cachedInsight, setCachedInsight] = useState<Insight>()

  useEffect(() => {
    const element = actions.current
    if (!element) return
    const observer = new IntersectionObserver(([entry]) => {
      setStuck(entry.boundingClientRect.top <= 0 && entry.intersectionRatio < 1)
    }, { threshold: [0, 1], rootMargin: '-1px 0px 0px 0px' })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const element = panel.current
    if (!open || !element || !actions.current) return
    if (element.getBoundingClientRect().top < actions.current.getBoundingClientRect().bottom) {
      element.scrollIntoView({ block: 'start' })
    }
  }, [open])

  return <>
    <div ref={actions} className="article-actions" data-stuck={stuck || undefined}>
      <TableOfContents compact />
      <Button ref={trigger} className="article-action" aria-expanded={open} aria-controls={panelId}
        onClick={() => setOpen(value => !value)}>{open ? '收起导读' : 'AI 导读'}</Button>
      <Button className="article-action" onClick={event => inspect(event.currentTarget, 'article')}>拆解本文</Button>
      <BackToTop />
    </div>
    <aside ref={panel} id={panelId} className="article-assistant" aria-label="文章 AI 导读" hidden={!open} onKeyDown={event => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setOpen(false)
      trigger.current?.focus({ preventScroll: true })
    }}>
      {open && <Suspense fallback={<p role="status">正在加载导读工具…</p>}>
        <ArticleInsight articlePath={pathname} cachedInsight={cachedInsight} onComplete={setCachedInsight} />
      </Suspense>}
    </aside>
  </>
}
export default ArticleAssistant
