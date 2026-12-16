import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { completeArticleReport } from './lib/article-report.mjs'
import { getArticle, getPageMetadata } from '../src/content/catalog.ts'
import { enrichHead } from './lib/html.mjs'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
let count = 0
function visit(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name)
    if (entry.isDirectory()) visit(file)
    else if (entry.name === 'index.html') {
      const route = '/' + path.relative(dist, file).split(path.sep).join('/').replace(/index\.html$/, '')
      const metadata = getPageMetadata(route)
      const html = enrichHead(readFileSync(file, 'utf8'), metadata)
      writeFileSync(file, html)
      if (getArticle(route)?.status === 'published') {
        const report = path.join(directory, 'article-trace.json')
        const data = completeArticleReport(route, JSON.parse(readFileSync(report, 'utf8')), html)
        writeFileSync(report, JSON.stringify(data))
      }
      count += 1
    }
  }
}
visit(dist)
if (!count) throw new Error('No generated HTML pages found')
console.log(`Applied catalog metadata to ${count} static pages.`)
