import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { normalizeRoute, pagePathToRoute } from '../../src/lib/pageRoutes.ts'
import { searchKey } from '../../shared/ai/ranking.ts'

export function auditCatalog({ root, categories, seriesCatalog = {}, articleTopics }) {
  const errors = []
  const ids = new Set()
  const categoryPaths = new Set()
  const articles = new Map()
  const seriesCategories = new Map()
  const publicationOrders = new Set()
  const pointLabels = new Map()
  const aliases = new Set()
  for (const category of categories) {
    if (!category.id || ids.has(category.id)) errors.push(`catalog: missing or duplicate category id ${category.id}`)
    ids.add(category.id)
    const work = category.section === 'work'
    if (work && !/^\/(?:projects\/#project-[\w-]+|inside\/)$/.test(category.path)) errors.push(`catalog: invalid work destination ${category.path}`)
    if ((!work && !category.path?.startsWith('/posts/')) || categoryPaths.has(normalizeRoute(category.path))) errors.push(`catalog: invalid or duplicate category path ${category.path}`)
    categoryPaths.add(normalizeRoute(category.path))
    if (!category.label?.trim() || !['blog', 'english', 'work'].includes(category.section)) errors.push(`catalog: invalid category ${category.id}`)
    if (!work && !existsSync(path.join(root, `pages${category.path}/Index.mdx`))) errors.push(`catalog: category ${category.id} has no index page`)
    for (const article of category.articles) {
      const route = normalizeRoute(article.path)
      const validPath = /^\/posts\/[\w/-]+$/.test(article.path) ||
        (article.status === 'reserved' && /^\/posts\/[\w/-]+(?: [\w-]+)+$/.test(article.path))
      if (!validPath || articles.has(route)) errors.push(`catalog: invalid or duplicate article path ${article.path}`)
      if (!article.title?.trim() || !article.description?.trim()) errors.push(`catalog: ${route} needs a title and description`)
      if (article.status === 'published') for (const name of article.aliases ?? []) {
        const key = searchKey(name)
        if (!key || aliases.has(key)) errors.push(`catalog: empty or duplicate alias "${name}" for ${route}`)
        aliases.add(key)
      }
      if (!work && article.status === 'published') {
        const order = article.publicationOrder
        if (!Number.isSafeInteger(order) || order < 1 || publicationOrders.has(order)) {
          errors.push(`catalog: invalid or duplicate publicationOrder for ${route}`)
        }
        publicationOrders.add(order)
      }
      if (articleTopics && !work && article.status === 'published') {
        const topics = Object.entries(article.topics ?? {})
        // TopicSpace falls back to the first primary topic in catalog order.
        const primary = Object.keys(articleTopics).find(id => article.topics?.[id] === 3)
        if (!primary) errors.push(`catalog: ${route} needs a primary topic`)
        else {
          const label = article.point?.label ?? articleTopics[primary].label
          const key = searchKey(label)
          const previous = pointLabels.get(key)
          if (!key) errors.push(`catalog: empty point label for ${route}`)
          else if (previous) errors.push(`catalog: duplicate point label "${label}" on ${previous} and ${route}. Set a distinct point.label`)
          else pointLabels.set(key, route)
        }
        for (const [id, weight] of topics) {
          if (!Object.hasOwn(articleTopics, id) || ![1, 2, 3].includes(weight)) errors.push(`catalog: invalid topic ${id} on ${route}`)
        }
      }
      if (article.series) {
        const { id, topic } = article.series
        const definition = seriesCatalog[id]
        if (!definition?.title?.trim() || !definition.description?.trim() || !topic?.trim()) {
          errors.push(`catalog: invalid series or topic for ${route}`)
        }
        if (seriesCategories.has(id) && seriesCategories.get(id) !== category.id) {
          errors.push(`catalog: series ${id} spans multiple categories`)
        }
        seriesCategories.set(id, category.id)
      }
      if (!['published', 'planned', 'reserved'].includes(article.status)) errors.push(`catalog: invalid status for ${route}`)
      if (article.status === 'reserved' && !article.reason?.trim()) errors.push(`catalog: reserved page ${route} needs a reason`)
      const standalone = route === category.path
      if (standalone && (category.articles.some(other => other !== article && other.status !== 'reserved') || article.status !== 'published')) {
        errors.push(`catalog: standalone article ${route} must be the only published entry`)
      }
      const index = work && existsSync(path.join(root, `pages${route}/Index.mdx`))
      if (work && article.status === 'published' && !article.part?.trim()) errors.push(`catalog: missing work step ${route}`)
      const source = path.join(root, standalone || index ? `pages${route}/Index.mdx` : `pages${article.path}.mdx`)
      if (article.status !== 'planned' && !existsSync(source)) errors.push(`catalog: ${route} has no MDX source`)
      if (article.status === 'published' && existsSync(source) && !readFileSync(source, 'utf8').trim()) errors.push(`catalog: published article ${route} is empty`)
      if (article.status === 'planned' && existsSync(source)) errors.push(`catalog: planned article ${route} already has an MDX source; publish it or remove the source`)
      articles.set(route, article)
    }
  }
  function visit(directory) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name)
      if (entry.isDirectory()) visit(file)
      else if (entry.name.endsWith('.mdx') && entry.name !== 'Index.mdx') {
        const relative = path.relative(root, file).split(path.sep).join('/')
        if (!articles.has(normalizeRoute(pagePathToRoute(relative)))) errors.push(`${relative}: missing catalog metadata`)
      }
    }
  }
  visit(path.join(root, 'pages/posts'))
  return errors
}
