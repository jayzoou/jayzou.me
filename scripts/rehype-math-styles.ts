import type { Root } from 'hast'
import { EXIT, visit } from 'unist-util-visit'

// Run after rehype-katex. A static import lets both the HTML pass and SPA
// navigation resolve the same stylesheet, including when JS is disabled.
export default function rehypeMathStyles() {
  return (tree: Root) => {
    let math = false
    visit(tree, 'element', node => {
      const classes = node.properties.className
      if (Array.isArray(classes) && classes.includes('katex')) {
        math = true
        return EXIT
      }
    })
    if (!math) return
    const source = 'katex/dist/katex.min.css'
    tree.children.unshift({
      type: 'mdxjsEsm', value: `import '${source}'`,
      data: { estree: {
        type: 'Program', sourceType: 'module',
        body: [{ type: 'ImportDeclaration', source: { type: 'Literal', value: source }, specifiers: [], attributes: [] }],
      } },
    })
  }
}
