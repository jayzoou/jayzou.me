import { categories, sections, getCategory, type Category } from '../content/catalog'

export const mainLinks = sections.map(section => ({
  id: section.id,
  to: getCategory(section.defaultCategory).path,
  label: section.label,
}))

export const categoryLinks = (section: Category['section']) => categories
  .filter(category => category.section === section && category.navigation)
