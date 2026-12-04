import { getCategory } from '../content/catalog'
import SectionNav from './SectionNav'
import PageList from './PageList'

const CategoryPage = ({ category }: { category: string }) => {
  const current = getCategory(category)
  return <>
    <SectionNav category={current} />
    <h1 className="category-title">{current.label}</h1>
    <PageList pages={current.articles} />
  </>
}

export default CategoryPage
