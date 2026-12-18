import { parse, serializeOuter } from 'parse5'
import { articleReport, compilation } from '../../src/lib/explore/articleReport.ts'
import { normalizeRoute } from '../../src/lib/pageRoutes.ts'

const attr = (node, name) => node.attrs?.find(item => item.name === name)?.value
const hasClass = (node, name) => attr(node, 'class')?.split(/\s+/).includes(name)
const text = node => node.value ?? (node.childNodes ?? []).map(text).join('')
// Exclude heading controls, hidden text and scripts from the public sample.
const headingText = node => ['button', 'script', 'style', 'template'].includes(node.tagName) ||
  attr(node, 'hidden') !== undefined || attr(node, 'aria-hidden') === 'true'
  ? '' : node.nodeName === '#text' ? node.value : (node.childNodes ?? []).map(headingText).join('')

// Read the final SSG output, including markup produced by components inside MDX.
export function completeArticleReport(route, input, html) {
  const record = compilation.parse(input)
  if (record.path !== normalizeRoute(route) || !record.moduleBytes) throw new Error('Compilation mismatch: ' + route)
  const page = { bytes: Buffer.byteLength(html), sections: 0, blocks: 0, html: '', heading: '', code: [], outline: [] }
  let main = false
  function visit(node, content = false) {
    if (node.tagName === 'title' && !content && !page.title) page.title = text(node)
    if (node.tagName === 'link' && attr(node, 'rel') === 'canonical') page.canonical = attr(node, 'href')
    if (node.tagName === 'meta' && attr(node, 'name') === 'description') page.description = attr(node, 'content')
    if (node.tagName === 'main') main = content = true
    if (content && node.tagName === 'h1' && !page.heading) page.heading = serializeOuter(node).slice(0, 800)
    if (content && ['h2', 'h3'].includes(node.tagName) && attr(node, 'id')) {
      page.sections++
      const id = attr(node, 'id')
      if (page.outline.length < 64 && /^[\w-]{1,100}$/.test(id)) {
        page.outline.push({ id, level: node.tagName, text: headingText(node).trim().slice(0, 240) })
      }
    }
    if (content && node.tagName === 'pre' && hasClass(node, 'shiki')) {
      page.blocks++
      if (page.blocks === 1) {
        page.html = serializeOuter(node).slice(0, 800)
        const code = node.childNodes.find(item => item.tagName === 'code')
        let remaining = 800
        for (const line of code?.childNodes ?? []) {
          if (!hasClass(line, 'line')) continue
          if (!remaining || page.code.length === 6) break
          const parts = []
          for (const part of line.childNodes) {
            if (!remaining || parts.length === 80) break
            const color = attr(part, 'style')?.match(/(?:^|;)\s*color:\s*(#[\da-f]{6,8})\b/i)?.[1]
            const value = text(part).slice(0, remaining)
            remaining -= value.length
            parts.push({ value, color })
          }
          page.code.push(parts)
        }
      }
    }
    for (const child of node.childNodes ?? []) visit(child, content)
  }
  visit(parse(html))
  if (!main) throw new Error('Missing article main: ' + route)
  return articleReport.parse({ ...record, page })
}
