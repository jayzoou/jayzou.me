import { createContext } from 'react'

export interface Heading {
  id: string
  text: string
  parentId: string
}

export const articleHeadingsContext = createContext<{ headings: Heading[]; activeId: string }>({ headings: [], activeId: '' })
