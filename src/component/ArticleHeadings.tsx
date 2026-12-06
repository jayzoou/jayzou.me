import { useEffect, useRef, useState, type ReactNode } from 'react'
import { articleHeadingsContext, type Heading } from './articleHeadingsContext'

export default function ArticleHeadings({ children }: { children: ReactNode }) {
  const [headings, setHeadings] = useState<Heading[]>([])
  const [activeId, setActiveId] = useState('')
  const [showTop, setShowTop] = useState(false)
  const progressBar = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const elements = Array.from(document.querySelectorAll<HTMLElement>('main h2[id], main h3[id]'))
    let sectionId = ''
    setHeadings(elements.map(element => {
      const subsection = element.tagName === 'H3'
      if (!subsection) sectionId = element.id
      return { id: element.id, text: element.textContent || '', parentId: subsection ? sectionId : '' }
    }))

    let frame = 0
    const updateActive = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        let current = ''
        for (const element of elements) {
          if (element.getBoundingClientRect().top > 96) break
          current = element.id
        }
        setActiveId(current)
        const scrollable = document.documentElement.scrollHeight - window.innerHeight
        const progress = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0
        if (progressBar.current) progressBar.current.style.transform = `scaleX(${progress})`
        setShowTop(window.scrollY > window.innerHeight * 1.5)
      })
    }
    updateActive()
    window.addEventListener('scroll', updateActive, { passive: true })
    window.addEventListener('resize', updateActive)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', updateActive)
      window.removeEventListener('resize', updateActive)
    }
  }, [])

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