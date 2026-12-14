import { useState } from 'react'

type Node = { value: number; left?: Node; right?: Node }

function Branch({ node, label = '根' }: { node: Node; label?: string }) {
  return <li>{label} {node.value}
    {(node.left || node.right) && <ul style={{ paddingLeft: '1rem' }}>
      {node.left && <Branch node={node.left} label="左" />}
      {node.right && <Branch node={node.right} label="右" />}
    </ul>}
  </li>
}

export default function SearchTree() {
  const [order, setOrder] = useState<number[]>([])
  let root: Node | undefined
  let height = 0
  for (const value of order) {
    let depth = 1
    if (!root) root = { value }
    else {
      let node: Node = root
      while (true) {
        const side = value < node.value ? 'left' : 'right'
        depth++
        const next: Node | undefined = node[side]
        if (next) node = next
        else {
          node[side] = { value }
          break
        }
      }
    }
    height = Math.max(height, depth)
  }
  return <section className="lesson-panel" aria-label="插入数字" data-knowledge-exclude="">
    <div className="lesson-controls">{[1, 2, 3, 4, 5, 6, 7].map(value =>
      <button key={value} disabled={order.includes(value)} onClick={() => setOrder([...order, value])}>{value}</button>)}
      <button onClick={() => setOrder([4, 2, 6, 1, 3, 5, 7])}>从中间开始</button>
      <button onClick={() => setOrder([])}>清空</button>
    </div>
    <p role="status">插入顺序&emsp;{order.join('、') || '任选一个数'}。树高 {height} 层</p>
    {root && <ul><Branch node={root} /></ul>}
  </section>
}
