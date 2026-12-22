import { createHash } from 'node:crypto'
import { parse } from 'parse5'
import { catalogSearchData } from '../../src/content/catalog.ts'

function children(node) { return node.childNodes || [] }
function find(node, predicate) {
  if (predicate(node)) return node
  for (const child of children(node)) { const match = find(child, predicate); if (match) return match }
}
function attribute(node, name) { return node.attrs?.find(attr => attr.name === name)?.value }
function text(node, separator = ' ') {
  if (['script', 'style', 'button', 'nav'].includes(node.tagName) || attribute(node, 'aria-hidden') === 'true' || attribute(node, 'class')?.split(' ').some(name => ['mermaid', 'article-assistant', 'sr-only'].includes(name))) return ''
  if (node.nodeName === '#text') return node.value
  // Reading spans and emphasis can split a single phrase. Preserve its original spaces.
  if (attribute(node, 'data-justify') !== undefined || node.tagName === 'strong') separator = ''
  return children(node).map(child => text(child, separator)).join(separator)
}

export function activityIndex(html, path, sections, registry) {
  const allowed = registry.filter(item => item.path === path)
  if (!allowed.length) return undefined
  const tree = parse(html)
  return allowed.map(({ id, anchor, capability, sections: targets }) => {
    if (!find(tree, node => attribute(node, 'data-reading-activity') === id)
      || ![anchor, ...targets].every(key => sections.some(section => section.anchor === key))) {
      throw new Error('Missing registered activity or section: ' + path + '#' + anchor)
    }
    return { id, anchor, capability }
  })
}

export function extractSections(html, title, startAt) {
  const main = find(parse(html), node => node.tagName === 'main')
  if (!main) throw new Error(`Missing article main: ${title}`)
  const sections = []
  let current = { heading: title, anchor: '', text: '' }
  function visit(node) {
    if (attribute(node, 'data-knowledge-exclude') !== undefined) return
    // Some interactive entry points are inline bookmarks inside a longer chapter.
    if (startAt && node.tagName === 'span' && attribute(node, 'id') === startAt) {
      if (current.text.trim()) sections.push(current)
      current = { heading: current.heading, anchor: startAt, text: '' }
      return
    }
    if (/^h[1-3]$/.test(node.tagName || '')) {
      if (current.text.trim()) sections.push(current)
      current = { heading: text(node, '').replace(/\s+/g, ' ').trim(), anchor: attribute(node, 'id') || '', text: '' }
      return
    }
    if (['p', 'pre', 'ul', 'ol', 'table', 'blockquote'].includes(node.tagName)) {
      current.text += `\n${text(node).replace(/\s+/g, ' ').trim()}`
      return
    }
    if (attribute(node, 'class')?.split(' ').includes('article-assistant')) return
    for (const child of children(node)) visit(child)
  }
  visit(main)
  if (current.text.trim()) sections.push(current)
  return sections.map(section => ({ ...section, text: section.text.trim().slice(0, 30000) })).filter(section => section.heading)
}

export function knowledgeVersion(articles) {
  const canonical = value => Array.isArray(value) ? value.map(canonical)
    : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])])) : value
  return createHash('sha256').update(JSON.stringify(canonical(articles))).digest('hex').slice(0, 20)
}

// Greedy packing in catalog order: flush the accumulated shard when appending the
// next article would push the measured size over the limit. A single oversized
// article still gets its own shard; order within the category is preserved.
export function packShards(articles, measure, limit = 50 * 1024) {
  const shards = []
  let current = []
  for (const article of articles) {
    if (current.length && measure([...current, article]) > limit) { shards.push(current); current = [] }
    current.push(article)
  }
  if (current.length) shards.push(current)
  return shards
}

// Cross-checks the manifest against the loaded shards (a Map of file -> shard).
// A missing Map entry means the listed shard file does not exist on disk.
export function auditKnowledgeIndex(index, shards) {
  const errors = []
  const seen = new Set()
  for (const entry of index.shards) {
    const shard = shards.get(entry.file)
    if (!shard) { errors.push(`Knowledge manifest lists a missing shard file: ${entry.file}`); continue }
    if (entry.articleCount !== shard.articles.length) errors.push(`Knowledge shard articleCount is stale: ${entry.file}`)
    const paths = shard.articles.map(article => article.path)
    if (JSON.stringify(entry.paths) !== JSON.stringify(paths)) errors.push(`Knowledge shard paths differ from its articles: ${entry.file}`)
    if (entry.category !== shard.category) errors.push(`Knowledge shard category differs from the manifest: ${entry.file}`)
    for (const path of paths) {
      if (seen.has(path)) errors.push(`Knowledge shards contain duplicate route: ${path}`)
      seen.add(path)
    }
  }
  return errors
}

export function auditKnowledge(knowledge, categories, htmlForRoute) {
  const errors = []
  const expected = new Map(categories.flatMap(category => category.articles
    .filter(article => article.status === 'published')
    .map(article => [`${article.path}/`, { ...article, catalog: catalogSearchData(article, category) }])))
  const seen = new Set()
  for (const article of knowledge.articles) {
    const metadata = expected.get(article.path)
    if (!metadata) { errors.push(`Knowledge contains unpublished or unknown route: ${article.path}`); continue }
    if (seen.has(article.path)) errors.push(`Knowledge contains duplicate route: ${article.path}`)
    seen.add(article.path)
    if (article.title !== metadata.title || article.description !== metadata.description ||
      JSON.stringify(article.aliases) !== JSON.stringify(metadata.aliases) ||
      JSON.stringify(article.catalog) !== JSON.stringify(metadata.catalog)) errors.push(`Knowledge metadata differs from catalog: ${article.path}`)
    for (const anchor of [metadata.startAt, metadata.searchTarget?.startAt]) {
      if (anchor && !article.sections.some(section => section.anchor === anchor)) errors.push(`Unindexed search destination: ${article.path}#${anchor}`)
    }
    const tree = parse(htmlForRoute(article.path))
    if (!article.sections.length) errors.push(`Knowledge has no body sections: ${article.path}`)
    for (const section of article.sections) if (section.anchor && !find(tree, node => attribute(node, 'id') === section.anchor)) errors.push(`Knowledge has missing anchor: ${article.path}#${section.anchor}`)
  }
  for (const route of expected.keys()) if (!seen.has(route)) errors.push(`Knowledge omits published article: ${route}`)
  if (knowledge.version !== knowledgeVersion(knowledge.articles)) errors.push('Knowledge content version is stale')
  return errors
}
