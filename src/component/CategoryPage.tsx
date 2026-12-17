import type { ReactNode } from 'react'
import { getCategory } from '../content/catalog'
import SectionNav from './SectionNav'
import PageList from './PageList'

const CategoryPage = ({ category, progress, children }: {
  category: string
  children?: ReactNode
  progress?: Readonly<Record<string, { storageKey: string; stepCount: number }>>
}) => {
  const current = getCategory(category)
  return <>
    <SectionNav category={current} />
    {children ?? <>
      <h1 className="sr-only">{current.label}</h1>
      <PageList category={current} progress={progress} />
    </>}
  </>
}

export default CategoryPage
