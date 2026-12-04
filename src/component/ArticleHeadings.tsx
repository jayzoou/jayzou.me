import { useEffect, useState, type ReactNode } from 'react'
import { articleHeadingsContext, type Heading } from './articleHeadingsContext'

export default function ArticleHeadings({ children }: { children: ReactNode }) {
  const [headings, setHeadings] = useState<Heading[]>([])
  const [activeId, setActiveId] = useState('')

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

  return <articleHeadingsContext.Provider value={{ headings, activeId }}>{children}</articleHeadingsContext.Provider>
}
