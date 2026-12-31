import { createContext } from 'react'
import type { useArticleBookmark } from '../lib/useArticleBookmark'

export interface Heading {
  id: string
  text: string
  parentId: string
  level: 2 | 3
}

export const articleHeadingsContext = createContext<{
  headings: Heading[]; activeId: string; showTop: boolean; remember: () => void
  bookmark?: ReturnType<typeof useArticleBookmark>
}>({ headings: [], activeId: '', showTop: false, remember: () => undefined })

// Only include query parameters explicitly shared by the lesson.
export const headingLinkSearch = createContext('')

export function visibleHeadings(headings: Heading[], activeId: string, compact: boolean) {
  const activeSection = headings.find(heading => heading.id === activeId)?.parentId || activeId
  const visible = compact ? headings : headings.filter(heading => !heading.parentId || heading.parentId === activeSection)
  return { activeSection, visible }
}
