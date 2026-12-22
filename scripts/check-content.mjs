import { fileURLToPath } from 'node:url'
import { auditContent } from './lib/content.mjs'
import { reservedPages, readingGroups as categories, getPageMetadata, seriesCatalog, articleTopics, articleMethods, topicMap } from '../src/content/catalog.ts'
import { auditCatalog } from './lib/catalog.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const result = auditContent({ root, reservedPages, metadataForRoute: getPageMetadata })
result.errors.push(...auditCatalog({ root, categories, seriesCatalog, articleTopics, articleMethods, topicMap }))
if (result.errors.length) {
  console.error(`Content check failed (${result.errors.length} problems):\n${result.errors.map(error => `- ${error}`).join('\n')}`)
  process.exitCode = 1
} else {
  console.log(`Content check passed: ${result.pageCount} pages, local links/assets/anchors, article discoverability (${result.reservedCount} documented reserved page).`)
}
