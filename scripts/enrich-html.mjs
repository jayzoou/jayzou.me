import { articleRedirects, migrationScript } from './article-redirects.ts'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { completeArticleReport } from './lib/article-report.mjs'
import { getArticleEntry, getPageMetadata } from '../src/content/catalog.ts'
import { normalizeRoute, pagePathToRoute } from '../src/lib/pageRoutes.ts'
import { enrichHead } from './lib/html.mjs'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const manifest = JSON.parse(readFileSync(path.join(dist, '.vite/manifest.json'), 'utf8'))
const pages = new Map(Object.keys(manifest).filter(key => key.endsWith('.mdx'))
  .map(key => [normalizeRoute(pagePathToRoute(key)), key]))

// Match Vite's static import order. Leave dynamic tools and other pages unloaded.
function pageAssets(route, published) {
  const page = pages.get(normalizeRoute(route))
  if (!page) throw new Error(`No MDX module for ${route}`)
  const visited = new Set()
  const styles = new Set()
  function collect(key) {
    if (visited.has(key)) return
    visited.add(key)
    const chunk = manifest[key]
    for (const dependency of chunk.imports ?? []) collect(dependency)
    for (const css of chunk.css ?? []) styles.add(css)
  }
  const modules = [page]
  if (published) modules.unshift('src/component/ArticleLayout.tsx')
  for (const key of modules) collect(key)
  return { styles, modules: modules.map(key => manifest[key].file) }
}

let count = 0
function visit(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name)
    if (entry.isDirectory()) visit(file)
    else if (entry.name === 'index.html') {
      const route = '/' + path.relative(dist, file).split(path.sep).join('/').replace(/index\.html$/, '')
      const metadata = getPageMetadata(route)
      const entry = getArticleEntry(route)
      let html = enrichHead(readFileSync(file, 'utf8'), metadata)
      const { styles, modules } = pageAssets(route, entry?.article.status === 'published')
      for (const css of styles) {
        const link = `<link rel="stylesheet" crossorigin href="/${css}">`
        if (!html.includes(`href="/${css}"`)) html = html.replace('</head>', link + '</head>')
      }
      // Start the requested route alongside the entry without executing it early.
      for (const file of modules) {
        const link = `<link rel="modulepreload" crossorigin href="/${file}">`
        if (!html.includes(`href="/${file}"`)) html = html.replace('</head>', link + '</head>')
      }
      writeFileSync(file, html)
      if (entry?.article.status === 'published') {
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

for (const [from, to] of articleRedirects) {
  const directory = path.join(dist, from)
  const file = path.join(directory, 'index.html')
  if (existsSync(file) && !readFileSync(file, 'utf8').includes('data-legacy-redirect')) throw new Error('Redirect would replace ' + from)
  const canonical = getPageMetadata(to.split('#')[0]).canonical
  mkdirSync(directory, { recursive: true })
  writeFileSync(file, `<!doctype html><html lang="zh-CN" data-legacy-redirect><head><meta charset="utf-8">
<meta name="robots" content="noindex"><link rel="canonical" href="${canonical}">
${migrationScript(from, to)}<meta http-equiv="refresh" content="0; url=${to}"><title>页面已迁移</title></head>
<body><a href="${to}">打开新教程</a></body></html>`)
}
