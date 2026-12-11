import { getCategory } from '../content/catalog'
import SectionNav from './SectionNav'
import PageList from './PageList'

const CategoryPage = ({ category, progress }: {
  category: string
  progress?: Readonly<Record<string, { storageKey: string; stepCount: number }>>
}) => {
  const current = getCategory(category)
  return <>
    <SectionNav category={current} />
    <h1 className="sr-only">{current.label}</h1>
    <PageList category={current} progress={progress} />
  </>
}

export default CategoryPage
