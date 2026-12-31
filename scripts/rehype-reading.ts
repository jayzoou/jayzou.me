import { createHash } from 'node:crypto'
import type { Element, ElementContent, Root } from 'hast'
import { visit } from 'unist-util-visit'

const words = new Intl.Segmenter('zh-CN', { granularity: 'word' })

function span(className: string, children: ElementContent[]): Element {
  return { type: 'element', tagName: 'span', properties: { className: [className] }, children }
}

// Segment once at build time so hydration doesn't depend on the browser's dictionary.
function headingWords(text: string): ElementContent[] {
  const parts: ElementContent[] = []
  for (const { segment } of words.segment(text)) {
    const last = parts.at(-1)
    if (/^\p{Script=Han}{2,8}$/u.test(segment)) {
      parts.push(span('reading-word', [{ type: 'text', value: segment }]))
    } else if (last?.type === 'text') {
      last.value += segment
    } else {
      parts.push({ type: 'text', value: segment })
    }
  }
  return parts
}

export default function rehypeReading() {
  return (tree: Root, file?: { value?: unknown }) => {
    const toolbar = tree.children.find(node => node.type === 'element' && node.tagName === 'article-tools')
    if (toolbar?.type !== 'element') return
    // A cached page must not silently select block N of a newer MDX document.
    const revision = createHash('sha256').update(String(file?.value ?? '')).digest('hex').slice(0, 10)
    let block = 0
    let sections = 0
    visit(tree, 'element', node => {
      if (node.tagName === 'h2' || node.tagName === 'h3') sections++
      if (node.tagName === 'p' || node.tagName === 'pre') {
        toolbar.properties['data-inline'] = 'yes'
        node.properties['data-aju'] = (node.tagName === 'pre' ? 'c' : 'p') + (++block) + '-' + revision
      }
      const first = node.children[0]
      if (node.children.length !== 1) return
      // :only-child also matches a single strong surrounded by plain text.
      if (node.tagName === 'p' && first?.type === 'element' && first.tagName === 'strong') {
        node.properties['data-reading-point'] = ''
      }
      if (first?.type !== 'text') return
      const text = first.value
      if (node.tagName === 'h1') {
        const split = text.indexOf('，') + 1
        if (!split) return
        // Inline blocks would otherwise add a space to the accessible name.
        node.properties.ariaLabel = text
        node.children = [text.slice(0, split), text.slice(split)].map(part => span('title-part', headingWords(part)))
      } else if (node.tagName === 'h2' || node.tagName === 'h3') {
        node.children = headingWords(text)
      }
      if (node.tagName !== 'p' || text.length < 40) return
      // Avoid stretching identifiers, English and inline markup to fill a line.
      const han = text.match(/\p{Script=Han}/gu)?.length ?? 0
      if (han < text.length * .68 || /[a-z0-9]{8}/i.test(text)) return
      node.properties['data-justify'] = ''
      const tail = text.match(/\p{Script=Han}{5}[。？！]$/u)?.[0]
      if (tail) {
        first.value = text.slice(0, -tail.length)
        node.children.push(span('reading-tail', [{ type: 'text', value: tail }]))
      }
    })
    if (sections === 1 && tree.children.some(node => 'name' in node && node.name === 'Reading')) {
      toolbar.properties['data-short'] = 'yes'
    }
  }
}
