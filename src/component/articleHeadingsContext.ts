import { createContext } from 'react'

export interface Heading {
  id: string
  text: string
  parentId: string
  level: 2 | 3
}

export const articleHeadingsContext = createContext<{ headings: Heading[]; activeId: string; showTop: boolean }>({ headings: [], activeId: '', showTop: false })

// Only include query parameters explicitly shared by the lesson.
export const headingLinkSearch = createContext('')

export function visibleHeadings(headings: Heading[], activeId: string, compact: boolean) {
  const activeSection = headings.find(heading => heading.id === activeId)?.parentId || activeId
  const visible = compact ? headings : headings.filter(heading => !heading.parentId || heading.parentId === activeSection)
  return { activeSection, visible }
}
