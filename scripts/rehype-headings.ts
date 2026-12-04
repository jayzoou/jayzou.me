import { relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Root } from 'hast'
import { visit } from 'unist-util-visit'
import { getArticle } from '../src/content/catalog.ts'
import { pagePathToRoute } from '../src/lib/pageRoutes.ts'

const pagesDirectory = fileURLToPath(new URL('../pages/', import.meta.url))

// Keep existing explicit IDs, and generate the same stable IDs previously used by TOC.
export default function rehypeHeadings() {
  return (tree: Root, file?: { path?: string }) => {
    const filename = file?.path ? relative(pagesDirectory, file.path).split(sep).join('/') : ''
    const article = filename ? getArticle(pagePathToRoute(`pages/${filename}`)) : undefined
    const used = new Set<string>()
    visit(tree, 'element', node => {
      if (node.properties.id) used.add(String(node.properties.id))
    })
    let index = article?.headingOffset ?? 0
    visit(tree, 'element', node => {
      if (!['h1', 'h2', 'h3'].includes(node.tagName)) return
      const base = `heading-${index++}`
      if (node.properties.id) return
      let id = base
      let suffix = 1
      while (used.has(id)) id = `${base}-${suffix++}`
      used.add(id)
      node.properties.id = id
    })

    if (article?.status !== 'published') return

    // Keep the original title and IDs. Older articles without an H1 use their catalog title.
    const title = tree.children.findIndex(node => node.type === 'element' && node.tagName === 'h1')
    if (title === -1) tree.children.unshift({
      type: 'element', tagName: 'h1', properties: {}, children: [{ type: 'text', value: article.title }],
    })
    tree.children.splice(Math.max(title, 0) + 1, 0, {
      type: 'element', tagName: 'article-tools', properties: {}, children: [],
    })
  }
}
