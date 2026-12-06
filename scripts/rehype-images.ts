import type { Root } from 'hast'
import { visit } from 'unist-util-visit'

// The first image stays eager for LCP; later markdown images load on demand.
export default function rehypeImages() {
  return (tree: Root) => {
    let first = true
    visit(tree, 'element', node => {
      if (node.tagName !== 'img') return
      node.properties.decoding = 'async'
      if (first) { first = false; return }
      node.properties.loading = 'lazy'
    })
  }
}