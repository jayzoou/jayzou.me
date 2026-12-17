const dom = [
  { id: 'page', x: 52 },
  { id: 'header', parent: 'page', x: 32 },
  { id: 'main', parent: 'page', x: 81 },
  { id: 'logo', parent: 'header', x: 15 },
  { id: 'nav', parent: 'header', x: 49 },
  { id: 'article', parent: 'main', x: 81 },
]

const children = new Map<string,string[]>()
for (const {id,parent} of dom) {
  if (parent) children.set(parent, [...(children.get(parent) ?? []), id])
}

function walk(breadth: boolean) {
  const pending = ['page']
  const order: string[] = []
  const depths = new Map([['page', 0]])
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
  return { order, frames, nodes: dom.map(node => ({ ...node, depth: depths.get(node.id) ?? 0 })) }
}

export const walks = { '深度优先': walk(false), '广度优先': walk(true) }
export type Method = keyof typeof walks
