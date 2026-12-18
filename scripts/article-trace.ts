import { relative, sep } from 'node:path'
import { readFile, stat } from 'node:fs/promises'
import type { Root } from 'hast'
import type { Plugin } from 'vite'
import { visit } from 'unist-util-visit'
import { getArticle } from '../src/content/catalog.ts'
import { normalizeRoute, pagePathToRoute } from '../src/lib/pageRoutes.ts'
import { articleReport, type Compilation } from '../src/lib/explore/articleReport.ts'

type File = { path?: string; value: string | Uint8Array }

// A dev visit is a client render. Only offer a separate, labelled last-build
// snapshot for the same public file if the MDX hasn't been edited since.
async function lastBuild(record: Compilation) {
  if (!record.file) return
  const file = 'dist' + record.path + '/article-trace.json'
  try {
    if ((await stat(record.file)).mtimeMs > (await stat(file)).mtimeMs) return
    const saved = articleReport.parse(JSON.parse(await readFile(file, 'utf8')))
    if (saved.path === record.path && saved.file === record.file && saved.bytes === record.bytes &&
      saved.lines === record.lines && saved.titleLine === record.titleLine) return saved.page
  } catch { /* Development also works without a production build. */ }
}

// Keep observations outside the page module so normal readers never load reports.
export function articleTrace() {
  const records = new Map<string, Compilation>()
  function route(file: string) {
    return normalizeRoute(pagePathToRoute(relative(process.cwd(), file).split(sep).join('/')))
  }
  function before() {
    return (tree: Root, file: File) => {
      if (!file.path) return
      const path = route(file.path)
      if (getArticle(path)?.status !== 'published') return
      const text = typeof file.value === 'string' ? file.value : Buffer.from(file.value).toString('utf8')
      const lines = text.split(/\r?\n/)
      const title = tree.children.find(node => node.type === 'element' && node.tagName === 'h1')
      const record: Compilation = {
        path, bytes: Buffer.byteLength(text), lines: lines.length, moduleBytes: 0,
        file: relative(process.cwd(), file.path).split(sep).join('/'), sources: [],
        paragraphs: 0, blocks: 0, language: '', highlighted: 0, spans: 0,
        anchors: [], headings: 0, generated: 0,
        suppliedTitle: !title,
      }
      // Component headings don't pass through rehypeHeadings. Only record
      // literal public headings at real JSX nodes, never expressions or props.
      visit(tree, node => {
        if (!node.position || !('name' in node) || (node.name !== 'Heading2' && node.name !== 'Heading3')) return
        const line = node.position.start.line
        const source = lines[line - 1]
        const match = /^<(Heading[23]) id="([\w-]{1,100})"(?: className="al-first")?>[^<>{}]+<\/\1>$/.exec(source)
        if (match && match[1] === node.name && source.length <= 800 && record.sources && record.sources.length < 64) {
          record.sources.push({ id: match[2], line, source })
        }
      })
      // Only expose a plain Markdown title whose source is exactly its public text.
      if (title?.type === 'element' && title.position && title.children.length === 1) {
        const line = lines[title.position.start.line - 1]
        const child = title.children[0]
        if (child?.type === 'text' && line === '# ' + child.value && line.length <= 800) record.titleLine = line
      }
      visit(tree, 'element', node => {
        if (node.tagName === 'p') record.paragraphs++
        if (node.tagName === 'pre') {
          const code = node.children[0]
          if (code?.type !== 'element' || code.tagName !== 'code') return
          record.blocks++
          if (record.blocks === 1) record.language = String(code.properties.className ?? '').match(/language-([\w+#.-]+)/)?.[1]?.slice(0, 48) ?? ''
        }
        if (/^h[123]$/.test(node.tagName) && !node.properties.id) record.generated++
      })
      records.set(path, record)
    }
  }
  function after() {
    return (tree: Root, file: File) => {
      const record = file.path && records.get(route(file.path))
      if (!record) return
      const lines = String(file.value).split(/\r?\n/)
      visit(tree, 'element', node => {
        if (/^h[123]$/.test(node.tagName) && node.properties.id) {
          const line = node.position?.start.line
          const id = String(node.properties.id)
          const child = node.children[0]
          if (line && record.sources && record.sources.length < 64 && /^[\w-]{1,100}$/.test(id) &&
              child?.type === 'text' && node.children.length === 1 && lines[line - 1].length <= 800 &&
              lines[line - 1] === '#'.repeat(Number(node.tagName[1])) + ' ' + child.value) {
            record.sources.push({ line, id, source: lines[line - 1] })
          }
          record.headings++
          if (record.anchors.length < 5) record.anchors.push({
            level: node.tagName, line: node.position?.start.line ?? 0, id: String(node.properties.id),
          })
        }
        if (node.tagName === 'pre' && String(node.properties.className ?? node.properties.class).includes('shiki')) {
          record.highlighted++
          visit(node, 'element', part => {
            if (part.tagName === 'span' && part.properties.style) record.spans++
          })
        }
      })
    }
  }
  let build = false
  const plugin: Plugin = {
    name: 'article-compilation-trace',
    configResolved(config) { build = config.command === 'build' },
    transform(code, id, options) {
      if (options?.ssr || !id.endsWith('.mdx')) return
      const record = records.get(route(id))
      if (!record) return
      record.moduleBytes = Buffer.byteLength(code)
      if (build) this.emitFile({
        type: 'asset', fileName: record.path.slice(1) + '/article-trace.json', source: JSON.stringify(record),
      })
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.split('?')[0]
        if (!url?.endsWith('/article-trace.json')) return next()
        const record = records.get(normalizeRoute(url.slice(0, -'/article-trace.json'.length)))
        if (!record) return next()
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify({ ...record, page: await lastBuild(record) }))
      })
    },
  }
  return { before, after, plugin }
}
