import type { Element, Root } from 'hast'
import { visit } from 'unist-util-visit'

function elements(node: Element) {
  return node.children.filter((child): child is Element => child.type === 'element')
}

// Only compact plain four-column comparisons with two short numeric columns.
function compactNumbers(table: Element) {
  const [head, body] = elements(table)
  if (head?.tagName !== 'thead' || body?.tagName !== 'tbody') return false
  const rows = [...elements(head), ...elements(body)]
  return rows.length > 1 && rows.every((row, i) => {
    const cells = elements(row)
    return cells.length === 4 && cells.every(({ children }, column) => {
      const cell = children[0]
      if (children.length !== 1 || cell.type !== 'text' || cell.value.length > 9) return false
      return !i || column === 0 || column === 3 || /^[\d,.]{1,6}$/.test(cell.value)
    })
  })
}

export default function rehypeArticleTables() {
  return (tree: Root) => {
    visit(tree, 'element', node => {
      if (node.tagName === 'table' && compactNumbers(node)) node.properties['data-compact-numbers'] = ''
    })
    // Markdown tables already use the MDX element mapping. Explicit JSX tags do not.
    visit(tree, 'mdxJsxFlowElement', node => {
      if ('name' in node && node.name === 'table') node.name = 'ArticleTable'
    })
  }
}
