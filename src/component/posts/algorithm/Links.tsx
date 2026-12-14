import { useState } from 'react'

export default function Links() {
  const [nodes, setNodes] = useState(['A', 'B', 'C'])
  function move(key: string, append: boolean) {
    const rest = nodes.filter(item => item !== key)
    setNodes(append ? [...rest, key] : rest)
  }
  return <section className="lesson-panel" aria-label="移动节点">
    <p role="status">{['旧端', ...nodes, '新端'].join(' ↔ ')}</p>
    <div className="lesson-controls">
      {['A', 'B', 'C'].map(key => <button key={key} onClick={() => move(key, !nodes.includes(key))}>
        {nodes.includes(key) ? '摘下' : '接到末尾'} {key}
      </button>)}
      <button onClick={() => setNodes(['A', 'B', 'C'])}>重来</button>
    </div>
  </section>
}
