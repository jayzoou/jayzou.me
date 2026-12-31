import ReaderAsk from './ReaderAsk'
import { ArrowLeft, ArrowUpToLine, BookOpen, X } from 'lucide-react'
import changes from 'virtual:recent-articles'
import { articleHeadingsContext } from '../articleHeadingsContext'
import Button from '../ui/Button'
import { lazy, Suspense, useCallback, useContext, useEffect, useId, useRef, useState } from 'react'
import { useChapterJump } from '../../lib/useChapterJump'
import { useHydrated } from '../../lib/useHydrated'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { getArticleEntry, siteMetadata } from '../../content/catalog'
import TableOfContents from '../TableOfContents'
import { seriesMode, switchReadingMode } from '../posts/event-loop/lessonMode'
import type { Insight } from '../../../shared/ai/contracts'

const ArticleInsight = lazy(() => import('./ArticleInsight'))
function BackToTop() {
  const { showTop } = useContext(articleHeadingsContext)
  const { state } = useLocation()
  const navigate = useNavigate()
  if (!showTop) return null
  return <button type="button" className="back-to-top" aria-label="返回顶部" title="返回顶部" onClick={() => {
    if (/^#heading-\d+$/.test(location.hash)) {
      void navigate({ search: location.search, hash: '' }, { replace: true, state, preventScrollReset: true })
    }
    const instant = window.scrollY > window.innerHeight * 3 || matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: instant ? 'instant' : 'smooth' })
    const title = document.querySelector<HTMLElement>('main h1')
    if (title) { title.tabIndex = -1; title.focus({ preventScroll: true }) }
  }}><ArrowUpToLine size={18} aria-hidden /></button>
}

const articleDate = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
})

const ArticleAssistant = (props: { 'data-inline'?: string; 'data-short'?: string }) => {
  const mode = useContext(seriesMode)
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
  const jump = useChapterJump()
  const { remember } = useContext(articleHeadingsContext)
  const hideGuide = useCallback(() => setOpen(false), [])
  function closeGuide() {
    hideGuide()
    trigger.current?.focus({ preventScroll: true })
  }

  useEffect(() => {
    const element = actions.current
    if (!element) return
    // A page jump can move a partially visible toolbar straight to the sticky edge.
    // Include the area below the viewport so only the top clips it during that jump.
    const observer = new IntersectionObserver(([entry]) => {
      // During the page transition the toolbar can cross the inset by a fraction of a pixel.
      setStuck(entry.boundingClientRect.top < (entry.rootBounds?.top ?? 1) && entry.intersectionRatio < 1
        && getComputedStyle(element).position === 'sticky')
    }, { threshold: [0, 1], rootMargin: '-1px 0px 100% 0px' })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const element = panel.current
    if (!open || !element) return
    element.scrollTop = 0
    element.focus({ preventScroll: true })
  }, [open])

  return <>
    <div id="article-tools" ref={actions} className="article-actions" data-stuck={stuck || undefined}
      onClick={event => {
        if (open && event.target instanceof Element && event.target.closest('.toc-compact, .back-to-top, .map-mobile, .lab-toggle')) hideGuide()
      }}>
      {arrival ? <div className="experiment-arrival">
        <button type="button" onClick={returnToExample}><ArrowLeft size={15} aria-hidden/>{state?.fromIndex ? '返回问题' : '返回示例'}</button>
        <span>{hint}</span>
        <button type="button" aria-label="关闭实验提示" onClick={() => setHint('')}><X size={17} aria-hidden/></button>
      </div> : <>
        <TableOfContents compact />
        {props['data-short'] && mode && <Button className="article-action lab-toggle"
          aria-label={mode[0] ? '收起实验，直接阅读' : '展开实验，交互阅读'}
          title={mode[0] ? '直接阅读' : '交互阅读'} onClick={() => switchReadingMode(!mode[0], mode[1])}>
          {mode[0] ? '收起实验' : '展开实验'}
        </Button>}
        <Button ref={trigger} className="article-action guide-trigger" aria-expanded={open} aria-controls={panelId}
          aria-label={open ? '收起导读' : 'AI 导读'} onClick={() => setOpen(value => !value)}>
          <BookOpen size={18} aria-hidden /><span>{open ? '收起导读' : 'AI 导读'}</span>
        </Button>
        {props['data-inline'] && <ReaderAsk path={pathname.replace(/\/?$/, '/')} stuck={stuck} onOpen={hideGuide} />}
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
    <aside ref={panel} id={panelId} className="article-assistant" aria-label="文章 AI 导读" tabIndex={-1} hidden={!open} onKeyDown={event => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      closeGuide()
    }}>
      {open && <>
        <div className="insight-header">AI 导读<button type="button" aria-label="关闭导读" onClick={closeGuide}><X size={18} /></button></div>
        <Suspense fallback={<p role="status">正在加载导读工具…</p>}>
          <ArticleInsight articlePath={pathname} cachedInsight={cachedInsight} onComplete={setCachedInsight}
            onJump={(event, id) => jump(event, id, () => { remember(); hideGuide() })} />
        </Suspense>
      </>}
    </aside>
  </>
}
export default ArticleAssistant
