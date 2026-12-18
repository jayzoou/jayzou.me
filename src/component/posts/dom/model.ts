export interface ElementNode {
  id: string
  parent?: string
  element: HTMLElement
  name: string
  text: string
  x: number
}

const permitted = new Set(['div', 'p', 'span', 'strong', 'code', 'b', 'button'])

// The two public roots are supplied by the lessons, never by a URL selector.
// Project element children only. Text belongs to the displayed element.
export function readElements(root: HTMLElement) {
  const elements: ElementNode[] = []
  function read(element: HTMLElement, depth: number, x: number, parent?: string): string {
    const id = String(elements.length + 1)
    const node = { id, parent, element, name: element.localName, text: '', x }
    elements.push(node)
    const children = depth < 2 ? Array.from(element.children).filter((child): child is HTMLElement =>
      child instanceof HTMLElement && permitted.has(child.localName) && !child.hidden && !child.isContentEditable
    ).slice(0, 2) : []
    const parts: string[] = []
    for (const child of element.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) parts.push(child.textContent ?? '')
      if (!(child instanceof HTMLElement) || !children.includes(child)) continue
      const left = children.indexOf(child) === 0
      const position = children.length === 1 ? x : x + (left ? -1 : 1) * (depth ? 12 : 25)
      parts.push(read(child, depth + 1, position, id))
    }
    node.text = parts.join(' ').replace(/\s+/g, ' ').trim().slice(0, 120)
    return node.text
  }
  read(root, 0, 50)
  // Two paragraphs may have identical tag names. Retain their distinct identities.
  const occurrences = new Map<string, number>()
  for (const node of elements) {
    const tag = node.element.localName
    if (elements.filter(item => item.element.localName === tag).length < 2) continue
    const n = (occurrences.get(tag) ?? 0) + 1
    occurrences.set(tag, n)
    node.name += n === 1 ? '₁' : '₂'
  }
  return elements
}
