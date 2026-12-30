import ReaderAsk from './ReaderAsk'
import { ArrowLeft, ArrowUpToLine, X } from 'lucide-react'
import changes from 'virtual:recent-articles'
import { articleHeadingsContext } from '../articleHeadingsContext'
import Button from '../ui/Button'
import { lazy, Suspense, useContext, useEffect, useId, useRef, useState } from 'react'
import { useHydrated } from '../../lib/useHydrated'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { getArticleEntry, siteMetadata } from '../../content/catalog'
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

const articleDate = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
})

const ArticleAssistant = (props: { 'data-inline'?: string }) => {
  const { pathname, state } = useLocation()
  const entry = getArticleEntry(pathname)
  const category = entry?.category
  const change = changes.find(item => item.path === entry?.article.path)
  const panelId = useId()
  const actions = useRef<HTMLDivElement>(null)
  const firstStep = useRef<number | undefined>(undefined)
  const navigate = useNavigate()
  const hydrated = useHydrated()
  const [hint, setHint] = useState(() => typeof state?.experimentHint === 'string' ? state.experimentHint : '')
  const arrival = hydrated && hint
  useEffect(() => {
    if (!arrival) return
    // Some article experiments push extra history entries as readers change steps.
    firstStep.current = window.history.state?.idx
    const target = document.getElementById(window.location.hash.slice(1))
    if (!target?.hasAttribute('data-lab-anchor')) return
    const frame = requestAnimationFrame(() => {
      const bar = actions.current
      if (bar && target.getBoundingClientRect().top < bar.offsetHeight) {
        target.scrollIntoView({ block: 'start', behavior: 'instant' })
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [arrival])
  function returnToExample() {
    const start = firstStep.current
    const current = window.history.state?.idx
    const steps = typeof current === 'number' && start !== undefined ? Math.max(0, current - start) : 0
    void navigate(-1 - steps)
  }
  const panel = useRef<HTMLElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [stuck, setStuck] = useState(false)
  const [cachedInsight, setCachedInsight] = useState<Insight>()

  useEffect(() => {
    const element = actions.current
    if (!element) return
    // A page jump can move a partially visible toolbar straight to the sticky edge.
    // Include the area below the viewport so only the top clips it during that jump.
    const observer = new IntersectionObserver(([entry]) => {
      // During the page transition the toolbar can cross the inset by a fraction of a pixel.
      setStuck(entry.boundingClientRect.top < (entry.rootBounds?.top ?? 1) && entry.intersectionRatio < 1)
    }, { threshold: [0, 1], rootMargin: '-1px 0px 100% 0px' })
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
    <div id="article-tools" ref={actions} className="article-actions" data-stuck={stuck || undefined}>
      {arrival ? <div className="experiment-arrival">
        <button type="button" onClick={returnToExample}><ArrowLeft size={15} aria-hidden/>{state?.fromIndex ? '返回问题' : '返回示例'}</button>
        <span>{hint}</span>
        <button type="button" aria-label="关闭实验提示" onClick={() => setHint('')}><X size={17} aria-hidden/></button>
      </div> : <>
        <TableOfContents compact />
        <Button ref={trigger} className="article-action" aria-expanded={open} aria-controls={panelId}
          onClick={() => setOpen(value => !value)}>{open ? '收起导读' : 'AI 导读'}</Button>
        {props['data-inline'] && <ReaderAsk path={pathname.replace(/\/?$/, '/')} />}
        {category && category.section !== 'work' && <div className="article-byline" data-knowledge-exclude="">
          <Link to="/" rel="author"><span className="sr-only">作者 </span>{siteMetadata.name}</Link>
          <span> · {category.label}</span>
          {change && <time dateTime={new Date(change.at).toISOString()}
            title={change.added ? '正文首次提交（北京时间）' : '正文最近更新（北京时间）'}>
            <span>{change.added ? '初版' : '更新'} </span>{articleDate.format(change.at).replace(/\//g, '.')}
          </time>}
        </div>}
        <BackToTop />
      </>}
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
