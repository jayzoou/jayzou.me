import { currentSection, observePagePosition } from '../lib/observePagePosition'
import { articleReading } from '../lib/explore/articleReading'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { articleHeadingsContext, type Heading } from './articleHeadingsContext'

export default function ArticleHeadings({ children, path }: { children: ReactNode; path: string }) {
  const [headings, setHeadings] = useState<Heading[]>([])
  const [activeId, setActiveId] = useState('')
  const [showTop, setShowTop] = useState(false)
  const progressBar = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const main = document.querySelector('main')
    if (!main) return
    const toolbar = main.querySelector<HTMLElement>('.article-actions')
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
      const progress = scrollable > 0 ? Math.min(1, Math.max(0, top / scrollable)) : 0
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

  return <articleHeadingsContext.Provider value={{ headings, activeId, showTop }}>
    <div ref={progressBar} className="reading-progress" aria-hidden="true" />
    {children}
  </articleHeadingsContext.Provider>
}
