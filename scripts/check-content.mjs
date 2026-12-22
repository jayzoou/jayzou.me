import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { publicPaths, checkPublicLinks } from '../shared/ai/learningLinks.ts'
import { fileURLToPath } from 'node:url'
import { auditContent } from './lib/content.mjs'
import { getArticle, reservedPages, readingGroups as categories, getPageMetadata, seriesCatalog, articleTopics, articleMethods, topicMap } from '../src/content/catalog.ts'
import { auditCatalog } from './lib/catalog.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const result = auditContent({ root, reservedPages, metadataForRoute: getPageMetadata })
result.errors.push(...auditCatalog({ root, categories, seriesCatalog, articleTopics, articleMethods, topicMap }))
checkPublicLinks(publicPaths)
for (const { article } of publicPaths) {
  const [path, anchor] = article.split('#')
  const row = getArticle(path)
  if (row?.status !== 'published') result.errors.push('学习入口未关联已发布文章 ' + article)
  const html = readFileSync(join(root, 'dist', path, 'index.html'), 'utf8')
  if (!html.includes('<h1') || (anchor && !anchor.startsWith('rag=') && !html.includes('id="' + anchor + '"')))
    result.errors.push('缺少学习入口正文或锚点 ' + article)
}
if (result.errors.length) {
  console.error(`Content check failed (${result.errors.length} problems):\n${result.errors.map(error => `- ${error}`).join('\n')}`)
  process.exitCode = 1
} else {
  console.log(`Content check passed: ${result.pageCount} pages, local links/assets/anchors, article discoverability (${result.reservedCount} documented reserved page).`)
}
