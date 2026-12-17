import { useState } from 'react'
import { Lab } from './Kit'

export default function Buckets() {
  const [ids, setIds] = useState<string[]>([])
  return <Lab title="分配抽屉">
    <div className="al-actions">
      {['A02', 'A03', 'A12'].map(id => <button key={id} disabled={ids.includes(id)} onClick={() => setIds([...ids, id])}>放入 {id}</button>)}
      <button onClick={() => setIds([])}>清空</button>
    </div>
    <div role="status" className="al-versus">{['2', '3'].map(end => {
      const items = ids.filter(id => id.endsWith(end))
      return <div key={end}>{end} 号抽屉<b>{items.join('、') || '空'}</b>{items.length > 1 && '（冲突，要核对完整编号）'}</div>
    })}</div>
  </Lab>
}
