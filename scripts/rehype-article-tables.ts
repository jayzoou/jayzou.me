import type { Root } from 'hast'
import { visit } from 'unist-util-visit'

export default function rehypeArticleTables() {
  return (tree: Root) => {
    // Markdown tables already use the MDX element mapping. Explicit JSX tags do not.
    visit(tree, 'mdxJsxFlowElement', node => {
      if ('name' in node && node.name === 'table') node.name = 'ArticleTable'
    })
  }
}
