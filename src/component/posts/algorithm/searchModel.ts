type Branch = {
  id: number
  parent?: number
  depth: number
  left?: Branch
  right?: Branch
}

export const orders = {
  '从中间开始': [4, 2, 6, 1, 3, 5, 7],
  '从小到大': [1, 2, 3, 4, 5, 6, 7],
  '从大到小': [7, 6, 5, 4, 3, 2, 1],
}

export function buildTree(order: number[]) {
  const nodes: Branch[] = []
  function insert(node: Branch | undefined, id: number, parent?: Branch): Branch {
    if (!node) {
      const child = { id, parent: parent?.id, depth: parent ? parent.depth+1 : 0 }
      nodes.push(child)
      return child
    }
    if (id < node.id) node.left = insert(node.left, id, node)
    if (id > node.id) node.right = insert(node.right, id, node)
    return node
  }

  let root: Branch | undefined
  for (const id of order) root = insert(root, id)
  const sorted: number[] = []
  function read(node?: Branch) {
    if (!node) return
    read(node.left)
    sorted.push(node.id)
    read(node.right)
  }
  read(root)

  function search(target: number) {
    let node = root
    const path: number[] = []
    while (node) {
      path.push(node.id)
      if (node.id === target) break
      node = target < node.id ? node.left : node.right
    }
    return path
  }

  // The seven values keep the same horizontal order even as they change levels.
  const points = nodes.map(({ id, parent, depth }) => ({ id, parent, depth, x: 50 + (id-4)*13.5 }))
  const height = Math.max(0, ...nodes.map(node => node.depth+1))
  return { points, height, sorted, search }
}
