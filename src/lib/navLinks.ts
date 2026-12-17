import { categories, sections, getCategory, type Category } from '../content/catalog'

export const mainLinks = sections.map(section => ({
  id: section.id,
  to: getCategory(section.defaultCategory).path,
  label: section.label,
}))

export const categoryLinks = (section: Category['section']) => categories
  .filter(category => category.section === section && category.navigation)
  .map(category => {
    const published = category.articles.filter(article => article.status === 'published')
    return { ...category, path: published.length === 1 ? published[0].path : category.path }
  })
