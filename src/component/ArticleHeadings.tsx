import { articleReading } from '../lib/explore/articleReading'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { articleHeadingsContext, type Heading } from './articleHeadingsContext'

export default function ArticleHeadings({ children, path }: { children: ReactNode; path: string }) {
  const [headings, setHeadings] = useState<Heading[]>([])
  const [activeId, setActiveId] = useState('')
  const [showTop, setShowTop] = useState(false)
  const progressBar = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let elements: HTMLElement[] = []

    let frame = 0
    let activationOffset = 96
    const updateActive = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        let current = ''
        for (const element of elements) {
          if (element.getBoundingClientRect().top > activationOffset) break
          current = element.id
        }
        setActiveId(current)
        const scrollable = document.documentElement.scrollHeight - window.innerHeight
        const progress = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0
        if (progressBar.current) progressBar.current.style.transform = `scaleX(${progress})`
        setShowTop(window.scrollY > window.innerHeight * 1.5)
      })
    }
    const updateViewport = () => {
      const heading = elements[0]
      if (heading) activationOffset = Math.max(96, (parseFloat(getComputedStyle(heading).scrollMarginTop) || 0) + 1)
      updateActive()
    }
    const readHeadings = () => {
      elements = Array.from(document.querySelectorAll<HTMLElement>('main h2[id], main h3[id]'))
        .filter(element => !element.closest('[hidden]'))
      let sectionId = ''
      setHeadings(elements.map(element => {
        const subsection = element.tagName === 'H3'
        if (!subsection) sectionId = element.id
        return { level: subsection ? 3 : 2, id: element.id, text: element.textContent || '', parentId: subsection ? sectionId : '' }
      }))
      updateViewport()
    }
    readHeadings()
    const lesson = document.querySelector('main [data-lesson-mode]')
    const observer = new MutationObserver(records => {
      if (records.some(({ target, type }) => type === 'childList' ? target === lesson
        : target instanceof HTMLElement && target.dataset.lessonBeat)) readHeadings()
    })
    if (lesson) observer.observe(lesson, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden'] })
    window.addEventListener('scroll', updateActive, { passive: true })
    window.addEventListener('resize', updateViewport)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll', updateActive)
      window.removeEventListener('resize', updateViewport)
    }
  }, [])

  useEffect(() => {
    articleReading.publish({ path, headings, activeId })
  }, [path, headings, activeId])
  useEffect(() => () => articleReading.publish(), [])

  const backToTop = () => {
    window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    const title = document.querySelector<HTMLElement>('main h1')
    if (title) { title.tabIndex = -1; title.focus({ preventScroll: true }) }
  }

  return <articleHeadingsContext.Provider value={{ headings, activeId }}>
    <div ref={progressBar} className="reading-progress" aria-hidden="true" />
    {showTop && <button type="button" className="back-to-top" aria-label="返回顶部" onClick={backToTop}>↑</button>}
    {children}
  </articleHeadingsContext.Provider>
}
