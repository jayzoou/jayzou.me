class Item {
  prev: Item = this
  next: Item = this
  key: string

  constructor(key: string) {
    this.key = key
  }
}

export function makeList() {
  const nodes = new Map<string, Item>()
  const head = new Item('')
  const tail = new Item('')
  head.next = tail
  tail.prev = head
  function remove(key: string) {
    const node = nodes.get(key)
    if (!node) return
    node.prev.next = node.next
    node.next.prev = node.prev
    nodes.delete(key)
    return node
  }
  function append(key: string) {
    const found = remove(key)
    const node = found ?? new Item(key)
    node.prev = tail.prev
    node.next = tail
    tail.prev.next = node
    tail.prev = node
    nodes.set(key,node)
  }
  function order() {
    const keys = []
    for (let node=head.next; node!==tail; node=node.next) keys.push(node.key)
    return keys
  }
  return { order, remove, append, nodes, oldest: () => head.next.key }
}
