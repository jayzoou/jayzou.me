import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { normalizeRoute, pagePathToRoute } from '../../src/lib/pageRoutes.ts'
import { searchKey } from '../../shared/ai/ranking.ts'

export function auditCatalog({ root, categories, seriesCatalog = {}, articleTopics, articleMethods = {}, topicMap }) {
  const errors = []
  const ids = new Set()
  const categoryPaths = new Set()
  const articles = new Map()
  const seriesCategories = new Map()
  const publicationOrders = new Set()
  const filterNames = new Map()
  const used = new Set()
  for (const [id, { label }] of [...Object.entries(articleTopics ?? {}), ...Object.entries(articleMethods)]) {
    const key = searchKey(label ?? '')
    if (!/^[a-z][a-z0-9-]*$/.test(id) || (Object.hasOwn(articleTopics ?? {}, id) && Object.hasOwn(articleMethods, id))) {
      errors.push('catalog: invalid or duplicate filter id ' + id)
    }
    if (!key || filterNames.has(key)) errors.push(`catalog: empty or duplicate filter label "${label}" on ${filterNames.get(key)} and ${id}`)
    filterNames.set(key, id)
  }
  if (topicMap) {
    const { north, axes, south } = topicMap
    const ids = [...north, ...axes.flat(), ...south]
    if (axes.length !== 2 || axes.some(pair => pair.length !== 2) || [north, south].some(row => !row.length || row.length > 4)) {
      errors.push('catalog: map needs two slider pairs and 1–4 topics in each outer row')
    }
    for (const id of ids) {
      if (!Object.hasOwn(articleTopics, id) || ids.indexOf(id) !== ids.lastIndexOf(id)) {
        errors.push('catalog: invalid or duplicate map topic ' + id)
      }
    }
  }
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
        if (article.point) errors.push(`catalog: ${route} has an obsolete point. Use topics, methods and searchTerms`)
        if (!Object.keys(articleTopics).some(id => article.topics?.[id] === 3)) errors.push(`catalog: ${route} needs a primary topic`)
        for (const [kind, weights, vocabulary] of [
          ['topic', article.topics, articleTopics], ['method', article.methods, articleMethods],
        ]) {
          for (const [id, weight] of Object.entries(weights ?? {})) {
            if (!Object.hasOwn(vocabulary, id) || ![1, 2, 3].includes(weight)) errors.push(`catalog: invalid ${kind} ${id} on ${route}`)
            else used.add(id)
          }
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
  if (topicMap) {
    for (const id of filterNames.values()) {
      if (!used.has(id)) errors.push('catalog: no published article for ' + id)
    }
    for (const [a, b] of topicMap.axes) {
      if (![...articles.values()].some(row => row.status === 'published' && row.topics?.[a] && row.topics?.[b])) {
        errors.push(`catalog: no intersection for slider ${a} and ${b}`)
      }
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
