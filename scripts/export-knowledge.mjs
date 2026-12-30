import { readFile, mkdir, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { readingGroups as categories, catalogSearchData, featuredOrder } from '../src/content/catalog.ts'
import { knowledgeIndexSchema, knowledgeSchema, knowledgeShardSchema } from '../shared/ai/contracts.ts'
import { agentPath, agentNodes } from '../shared/ai/agentLesson.ts'
import { sdkNodes, sdkPath } from '../shared/ai/sdkLesson.ts'
import { streamNodes, streamPath } from '../shared/ai/streaming.ts'
import { ragPath } from '../shared/ai/rag.ts'
import { ragSections } from './lib/rag-sections.mjs'
import { activities, verifications } from '../shared/ai/activities.ts'
import { compileDecisions } from './lib/engineering.mjs'
import { readFileSync } from 'node:fs'
import { activityIndex, readingAnchors, extractSections, knowledgeVersion, packShards, readingBlocks, sectionErrors } from './lib/knowledge.mjs'

const lessons = new Map([[streamPath, streamNodes], [sdkPath, sdkNodes], [agentPath, agentNodes]])
const root = new URL('../dist/', import.meta.url)
const output = new URL('../build/api/server/data/', import.meta.url)
const shardDirectory = new URL('knowledge/', output)
const groups = await Promise.all(categories.map(async group => {
  const category = group.section === 'work' ? { ...group, label: '作品 · ' + group.label } : group
  return {
    category,
    articles: await Promise.all(category.articles.filter(article => article.status === 'published').map(async article => {
      const path = article.path + '/'
      const html = await readFile(new URL(`.${path}index.html`, root), 'utf8')
      const sections = extractSections(html, article.title, article.startAt)
      // The interactive map only renders one path at a time. Index the published
      // node explanations, linking directly to each node across all paths.
      for (const node of lessons.get(path) ?? []) {
        sections.push({ anchor: node.anchor, heading: node.label + ' · ' + node.name,
          text: [node.plain, node.technical, node.tip.question, node.tip.answer].filter(Boolean).join('\n') })
      }
      if (path === ragPath) sections.push(...ragSections())
      const errors = sectionErrors(path, sections, html)
      if (errors.length) throw new Error(errors.join('\n'))
      return { path, title: article.title, description: article.description, category: category.label,
        catalog: catalogSearchData(article, group), aliases: article.aliases,
        featuredOrder: featuredOrder(article), blocks: readingBlocks(html, sections, article.startAt),
        sections, activities: activityIndex(html, path, sections, activities) }
    })),
  }
}))
const articles = groups.flatMap(group => group.articles)
for (const [id, target] of Object.entries(verifications)) {
  const article = articles.find(item => item.path === target.path)
  if (target.labAnchor && !readFileSync(new URL(`.${target.path}index.html`, root), 'utf8').includes(`id="${target.labAnchor}"`))
    throw new Error('Missing interactive example: ' + target.path + '#' + target.labAnchor)
  const anchors = [target.anchor, target.related].filter(Boolean)
  if (id !== target.id || !anchors.every(anchor => article?.sections.some(s => s.anchor === anchor))) {
    throw new Error('Missing verification target: ' + id + ' → ' + target.path + '#' + target.anchor)
  }
}
const decisions = compileDecisions(articles, path => readFileSync(new URL(`.${path}index.html`, root), 'utf8'))
for (const article of articles) article.decisions = decisions.get(article.path)
const version = knowledgeVersion(articles)
knowledgeSchema.parse({ version, articles })

async function atomicWrite(directory, name, value) {
  const temporary = new URL(`.${name}-${process.pid}.tmp`, directory)
  try {
    await writeFile(temporary, JSON.stringify(value))
    await rename(temporary, new URL(name, directory))
  } finally {
    await rm(temporary, { force: true })
  }
}

await mkdir(shardDirectory, { recursive: true })
const shards = []
for (const { category, articles: categoryArticles } of groups) {
  if (!categoryArticles.length) continue
  const slug = category.id.replaceAll('/', '-')
  const parts = packShards(categoryArticles, batch => gzipSync(JSON.stringify(batch)).length, 50 * 1024)
  for (const [index, part] of parts.entries()) {
    const file = `knowledge/${slug}${index ? `-${index + 1}` : ''}.json`
    await atomicWrite(shardDirectory, file.slice('knowledge/'.length), knowledgeShardSchema.parse({ category: category.label, articles: part }))
    shards.push({ file, category: category.label, articleCount: part.length, paths: part.map(article => article.path) })
  }
}
// The manifest is the commit point: swap it in only after every shard is on disk.
const index = knowledgeIndexSchema.parse({ version, shards })
await atomicWrite(output, 'knowledge.json', index)
await atomicWrite(root, 'reading-index.json', { version,
  anchors: readingAnchors(articles) })
const listed = new Set(shards.map(shard => shard.file.slice('knowledge/'.length)))
for (const name of await readdir(shardDirectory)) if (!listed.has(name)) await rm(new URL(name, shardDirectory), { force: true })
console.log(`Exported ${articles.length} published articles for AI in ${shards.length} shards (${version})`)
