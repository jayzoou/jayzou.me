import type { ReactNode } from 'react'
import { getCategory } from '../content/catalog'
import SectionNav from './SectionNav'
import PageList from './PageList'

const CategoryPage = ({ category, children }: {
  category: string
  children?: ReactNode
}) => {
  const current = getCategory(category)
  return <>
    <SectionNav category={current} />
    {children ?? <>
      <h1 className="sr-only">{current.label}</h1>
      <PageList category={current} />
    </>}
  </>
}

export default CategoryPage
