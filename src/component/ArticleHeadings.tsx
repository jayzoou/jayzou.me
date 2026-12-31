import { currentSection, observePagePosition } from '../lib/observePagePosition'
import { articleReading } from '../lib/explore/articleReading'
import { useArticleBookmark } from '../lib/useArticleBookmark'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CornerUpLeft, X } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { articleHeadingsContext, type Heading } from './articleHeadingsContext'

// After history restoration, Tab should continue from the visible passage.
function focusPassage() {
  const main = document.querySelector('main')
  if (!main) return
  const line = parseFloat(getComputedStyle(main).getPropertyValue('--article-toolbar-height')) || 52
  for (const y of [line + 32, line + 80, window.innerHeight / 2]) {
    const passage = document.elementFromPoint(main.getBoundingClientRect().x + main.clientWidth / 2, y)
      ?.closest<HTMLElement>('p, h1, h2, h3, li, pre, figure, section, blockquote')
    if (!passage || !main.contains(passage)) continue
    if (!passage.hasAttribute('tabindex')) passage.tabIndex = -1
    passage.focus({ preventScroll: true })
    return
  }
  main.focus({ preventScroll: true })
}

export default function ArticleHeadings({ children, path }: { children: ReactNode; path: string }) {
  const [headings, setHeadings] = useState<Heading[]>([])
  const bookmark = useArticleBookmark(path, headings)
  const [activeId, setActiveId] = useState('')
  const [showTop, setShowTop] = useState(false)
  const progressBar = useRef<HTMLDivElement>(null)
  const { key } = useLocation()
  const [restoration, setRestoration] = useState<{ key: string; resume: boolean }>()
  const returning = useRef(false)
  const navigate = useNavigate()
  const [origin, setOrigin] = useState<{ key: string; index: number; top: number }>()
  function remember() {
    // A sequence of lookups keeps the spot before the first jump.
    if (!origin) setOrigin({ key, index: window.history.state?.idx, top: window.scrollY })
  }
  function resume() {
    if (!origin) return
    const distance = window.history.state?.idx - origin.index
    // ScrollRestoration restores the exact position and original URL on POP.
    // Re-clicking the current fragment creates no history entry.
    if (distance > 0) {
      returning.current = true
      void navigate(-distance)
    } else {
      window.scrollTo({ top: origin.top, behavior: 'instant' })
      focusPassage()
    }
    setOrigin(undefined)
  }
  useEffect(() => {
    // Back can beat the router's first paint after a push. In that case React
    // sees the same location key twice, but the browser still emits popstate.
    const onPop = (event: PopStateEvent) => {
      setRestoration({ key: event.state?.key ?? 'default', resume: returning.current })
      returning.current = false
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  useEffect(() => {
    if (restoration?.key !== key) return
    setOrigin(previous => previous?.key === key ? undefined : previous)
    const active = document.activeElement
    if (!restoration.resume && !active?.closest('main :is(h1,h2,h3)[id]')) return
    const frame = requestAnimationFrame(() => {
      if (!restoration.resume && active !== document.activeElement) return
      const rect = active?.getBoundingClientRect()
      if (restoration.resume || (rect && (rect.bottom <= 0 || rect.top >= window.innerHeight))) focusPassage()
    })
    return () => cancelAnimationFrame(frame)
  }, [key, restoration])

  useEffect(() => {
    const main = document.querySelector('main')
    if (!main) return
    const toolbar = main.querySelector<HTMLElement>('.article-actions')
    const end = main.querySelector(':scope > :is(.article-example, [data-related-tools], .article-build, .article-pagination)')
    const all = Array.from(main.querySelectorAll<HTMLElement>('h2[id], h3[id]'))
      .filter(element => !element.closest('[hidden]'))
    const groups = main.querySelectorAll('details[data-chapters]')
    let elements = all
    function collect() {
      // Closed chapters have no layout position and would break scroll tracking.
      if (groups.length) elements = all.filter(element => !element.closest('details[data-chapters]:not([open])'))
      let sectionId = ''
      setHeadings(elements.map(element => {
        const subsection = element.tagName === 'H3'
        if (!subsection) sectionId = element.id
        return { level: subsection ? 3 : 2, id: element.id, text: element.textContent || '', parentId: subsection ? sectionId : '' }
      }))
    }
    collect()
    groups.forEach(group => group.addEventListener('toggle', collect))

    let activationOffset = 96
    const stop = observePagePosition(main, toolbar, () => {
      if (toolbar) main.style.setProperty('--article-toolbar-height', toolbar.offsetHeight + 'px')
      const heading = elements[0]
      if (heading) activationOffset = Math.max(96, (parseFloat(getComputedStyle(heading).scrollMarginTop) || 0) + 1)
    }, ({ top, height, scrollable, atEnd }) => {
      setActiveId(currentSection(elements, activationOffset, atEnd)?.id ?? '')
      const length = end ? top + end.getBoundingClientRect().top - height : scrollable
      const progress = length > 0 ? Math.min(1, Math.max(0, top / length)) : 0
      if (progressBar.current) progressBar.current.style.transform = `scaleX(${progress})`
      setShowTop(top > height * 1.5)
    })
    return () => {
      stop()
      groups.forEach(group => group.removeEventListener('toggle', collect))
      main.style.removeProperty('--article-toolbar-height')
    }
  }, [])

  useEffect(() => {
    articleReading.publish({ path, headings, activeId })
  }, [path, headings, activeId])
  useEffect(() => () => articleReading.publish(), [])

  return <articleHeadingsContext.Provider value={{ headings, activeId, showTop, remember, bookmark }}>
    <div ref={progressBar} className="reading-progress" hidden={headings.length < 2} aria-hidden="true" />
    {origin && <div className="toc-return">
      <button type="button" onClick={resume}><CornerUpLeft size={15} aria-hidden />回到原段</button>
      <button type="button" aria-label="忽略这次跳转" onClick={() => setOrigin(undefined)}><X size={15} aria-hidden /></button>
    </div>}
    {children}
  </articleHeadingsContext.Provider>
}
