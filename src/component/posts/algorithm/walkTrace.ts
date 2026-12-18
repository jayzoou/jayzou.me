const dom = [
  { id: 'page', x: 52 },
  { id: 'header', parent: 'page', x: 32 },
  { id: 'main', parent: 'page', x: 81 },
  { id: 'logo', parent: 'header', x: 15 },
  { id: 'nav', parent: 'header', x: 49 },
  { id: 'article', parent: 'main', x: 81 },
]

// Both the six-node example and an inspected subtree arrive in sibling order.
export function traceTree<T extends { id: string; parent?: string }>(nodes: readonly T[], breadth: boolean) {
  const children = new Map<string, string[]>()
  for (const { id, parent } of nodes) {
    if (parent) children.set(parent, [...(children.get(parent) ?? []), id])
  }
  const root = nodes[0].id
  const pending = [root]
  const order: string[] = []
  const depths = new Map([[root, 0]])
  const frames = [[...pending]]
  let head = 0
  while (head < pending.length) {
    const current = breadth ? pending[head++] : pending.pop()
    if (current === undefined) break
    order.push(current)
    const kids = children.get(current) ?? []
    for (const id of kids) depths.set(id, (depths.get(current) ?? 0) + 1)
    pending.push(...(breadth ? kids : [...kids].reverse()))
    frames.push(pending.slice(head))
  }
  return { order, frames, nodes: nodes.map(node => ({ ...node, depth: depths.get(node.id) ?? 0 })) }
}

export const walks = { '深度优先': traceTree(dom, false), '广度优先': traceTree(dom, true) }
export type Method = keyof typeof walks
