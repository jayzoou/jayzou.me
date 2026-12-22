import { articleRedirects, migrationScript, retiredArticles } from './article-redirects.ts'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { completeArticleReport } from './lib/article-report.mjs'
import { articleFeed, feedLink } from './article-feed.ts'
import { getArticleEntry, getPageMetadata } from '../src/content/catalog.ts'
import { articleListPath, articlesPath, feedPath, normalizeRoute, showsArticleList } from '../src/lib/pageRoutes.ts'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const manifest = JSON.parse(readFileSync(path.join(dist, '.vite/pages.json'), 'utf8'))
const pages = new Map(Object.entries(manifest).filter(([, entry]) => entry.path)
  .map(([source, entry]) => [entry.path, source]))

const site = JSON.parse(readFileSync(path.join(dist, 'sidepages.json'), 'utf8'))
if (site.version !== 1 || site.spa || Object.keys(site.pages).length !== pages.size || !pages.size) {
  throw new Error('Expected one static SidePages document per MDX page')
}

writeFileSync(path.join(dist, feedPath), articleFeed())
for (const [url, output] of Object.entries(site.pages)) {
  const route = normalizeRoute(url)
  const page = pages.get(url)
  if (!page) throw new Error(`No MDX module for ${route}`)
  const file = path.join(dist, output)
  const published = getArticleEntry(route)?.article.status === 'published'
  let html = readFileSync(file, 'utf8').replace('</head>', feedLink + '</head>')
  if (url === articlesPath) {
    // Both views share a static document. Apply the same query predicate before
    // first paint, outside the React tree. Never write the query to the page.
    const view = `<script>if ((${showsArticleList})(new URLSearchParams(location.search))) document.documentElement.dataset.listEntry = ''</script>`
    html = html.replace('</head>', view + '</head>')
  }
  // SidePages supplies page CSS and the hydration script. Start its direct
  // imports in parallel without preloading other pages or dynamic tools.
  const modules = ['src/main.tsx', page]
  if (published) modules.push('src/component/ArticleLayout.tsx')
  for (const src of new Set(modules.map(key => manifest[key].file))) {
    html = html.replace('</head>', `<link rel="modulepreload" crossorigin href="/${encodeURI(src)}"></head>`)
  }
  writeFileSync(file, html)
  if (published) {
    const report = path.join(path.dirname(file), 'article-trace.json')
    const data = completeArticleReport(route, JSON.parse(readFileSync(report, 'utf8')), html)
    writeFileSync(report, JSON.stringify(data))
  }
}
console.log(`Applied site preloads to ${pages.size} static pages.`)

for (const [from, to] of articleRedirects) {
  const directory = path.join(dist, from)
  const file = path.join(directory, 'index.html')
  if (existsSync(file) && !readFileSync(file, 'utf8').includes('data-legacy-redirect')) throw new Error('Redirect would replace ' + from)
  const canonical = getPageMetadata(to.split('#')[0]).canonical
  mkdirSync(directory, { recursive: true })
  writeFileSync(file, `<!doctype html><html lang="zh-CN" data-legacy-redirect><head><meta charset="utf-8">
<meta name="robots" content="noindex"><link rel="canonical" href="${canonical}">
${migrationScript(from, to)}<meta http-equiv="refresh" content="0; url=${to}"><title>页面已迁移</title></head>
<body><a href="${to}">打开新页面</a></body></html>`)
}

for (const route of retiredArticles) {
  const directory = path.join(dist, route)
  const file = path.join(directory, 'index.html')
  if (existsSync(file) && !readFileSync(file, 'utf8').includes('data-retired')) throw new Error('Retired route would replace ' + route)
  mkdirSync(directory, { recursive: true })
  writeFileSync(file, `<!doctype html><html lang="zh-CN" data-retired><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>文章已下线 · Jay Zou</title></head>
<body style="margin:12vh auto;padding:0 1.5rem;max-width:36rem;font:1rem/1.8 system-ui">
<main><h1>这篇文章已下线</h1><p>你可以回到<a href="${articleListPath}">全部文章</a>，或去<a href="/projects/">项目页</a>试试交互作品。</p></main>
</body></html>`)
}
