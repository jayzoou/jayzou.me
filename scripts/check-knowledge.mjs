import { isDeepStrictEqual } from 'node:util'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { readingGroups as categories } from '../src/content/catalog.ts'
import { knowledgeIndexSchema, knowledgeSchema, knowledgeShardSchema } from '../shared/ai/contracts.ts'
import { ragPath } from '../shared/ai/rag.ts'
import { checkRagSections } from './lib/rag-sections.mjs'
import { compileDecisions } from './lib/engineering.mjs'
import { auditKnowledge, auditKnowledgeIndex, readingAnchors } from './lib/knowledge.mjs'

const dist = new URL('../dist/', import.meta.url)
const data = new URL('../build/api/server/data/', import.meta.url)
const index = knowledgeIndexSchema.parse(JSON.parse(readFileSync(new URL('knowledge.json', data), 'utf8')))
const shards = new Map()
for (const entry of index.shards) {
  const file = new URL(entry.file, data)
  if (existsSync(file)) shards.set(entry.file, knowledgeShardSchema.parse(JSON.parse(readFileSync(file, 'utf8'))))
}
const errors = auditKnowledgeIndex(index, shards)
const listed = new Set(index.shards.map(shard => shard.file))
for (const name of readdirSync(new URL('knowledge/', data))) {
  if (name.endsWith('.json') && !listed.has(`knowledge/${name}`)) errors.push(`Knowledge directory contains an unlisted shard file: knowledge/${name}`)
}
const knowledge = knowledgeSchema.parse({ version: index.version, articles: index.shards.flatMap(shard => shards.get(shard.file)?.articles ?? []) })
errors.push(...auditKnowledge(knowledge, categories, route => readFileSync(new URL(`.${route}index.html`, dist), 'utf8')))
const decisions = compileDecisions(knowledge.articles, route => readFileSync(new URL(`.${route}index.html`, dist), 'utf8'))
for (const article of knowledge.articles) {
  if (article.path === ragPath) checkRagSections(article.sections)
  if (!isDeepStrictEqual(decisions.get(article.path), article.decisions)) errors.push('Stale decision records: ' + article.path)
}
const reading = JSON.parse(readFileSync(new URL('reading-index.json', dist), 'utf8'))
if (reading.version !== knowledge.version || JSON.stringify(reading.anchors) !== JSON.stringify(
  readingAnchors(knowledge.articles)
)) errors.push('Public reading anchors do not match this snapshot.')
if (existsSync(new URL('ai/knowledge.json', dist))) errors.push('The knowledge snapshot must be outside the public site output.')
if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1 }
else console.log(`Knowledge check passed: ${knowledge.articles.length} published articles in ${index.shards.length} shards, metadata, content version and source anchors.`)
