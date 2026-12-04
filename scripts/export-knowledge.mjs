import { readFile, mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { categories } from '../src/content/catalog.ts'
import { knowledgeSchema } from '../shared/ai/contracts.ts'
import { extractSections, knowledgeVersion } from './lib/knowledge.mjs'

const root = new URL('../dist/', import.meta.url)
const output = new URL('../build/api/server/data/', import.meta.url)
const articles = await Promise.all(categories.flatMap(category => category.articles.filter(article => article.status === 'published').map(async article => ({
  path: `${article.path}/`, title: article.title, description: article.description, category: category.label,
  sections: extractSections(await readFile(new URL(`.${article.path}/index.html`, root), 'utf8'), article.title),
}))))
const knowledge = knowledgeSchema.parse({ version: knowledgeVersion(articles), articles })
const temporary = new URL(`knowledge-${process.pid}.tmp`, output)
await mkdir(output, { recursive: true })
try {
  await writeFile(temporary, JSON.stringify(knowledge))
  await rename(temporary, new URL('knowledge.json', output))
} finally {
  await rm(temporary, { force: true })
}
console.log(`Exported ${articles.length} published articles for AI (${knowledge.version})`)
