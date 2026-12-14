import { useState } from 'react'

export default function Buckets() {
  const [ids, setIds] = useState<string[]>([])
  return <section className="lesson-panel" aria-label="分配抽屉" data-knowledge-exclude="">
    <div className="lesson-controls">
      {['A02', 'A03', 'A12'].map(id => <button key={id} disabled={ids.includes(id)} onClick={() => setIds([...ids, id])}>放入 {id}</button>)}
      <button onClick={() => setIds([])}>清空</button>
    </div>
    <div role="status">{['2', '3'].map(end => {
      const items = ids.filter(id => id.endsWith(end))
      return <p key={end}>{end} 号抽屉&emsp;{items.join('、') || '空'}{items.length > 1 && '（冲突，要核对完整编号）'}</p>
    })}</div>
  </section>
}
