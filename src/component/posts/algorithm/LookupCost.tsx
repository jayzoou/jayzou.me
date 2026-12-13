import { useState } from 'react'

type Product = { id: number; name: string }
type Task = 'one' | 'three' | 'repeated'
const sizes = [4, 8, 16]
const tasks: readonly { value: Task; label: string }[] = [
  { value: 'one', label: '只查第一件' },
  { value: 'three', label: '查三行订单' },
  { value: 'repeated', label: '查十批订单' },
]

function scan(products: readonly Product[], ids: readonly number[]) {
  let comparisons = 0
  const names = ids.map(id => {
    for (const product of products) {
      comparisons++
      if (product.id === id) return product.name
    }
    return '找不到商品'
  })
  return { names, comparisons }
}

function lookup(products: readonly Product[], ids: readonly number[]) {
  const byId = new Map<number, string>()
  for (const { id, name } of products) byId.set(id, name)
  return { names: ids.map(id => byId.get(id) ?? '找不到商品'), entries: byId.size, lookups: ids.length }
}

export default function LookupCost({ stage }: { stage: 'initial' | 'growth' | 'compare' }) {
  const [size, setSize] = useState(4)
  const [task, setTask] = useState<Task>('three')
  const [ran, setRan] = useState(false)
  const batch = [1, size, size + 1]
  const ids = task === 'one' ? [1] : task === 'repeated' ? Array.from({ length: 10 }, () => batch).flat() : batch
  const products = Array.from({ length: size }, (_, index) => ({ id: index + 1, name: `商品 ${index + 1}` }))
  const scanned = ran ? scan(products, ids) : undefined
  const indexed = ran && stage === 'compare' ? lookup(products, ids) : undefined

  return <section className="lesson-panel lesson-experiment" aria-label="订单商品查找">
    {stage !== 'initial' && <div className="lesson-controls" role="group" aria-label="商品数量">
      {sizes.map(count => <button type="button" key={count} aria-pressed={size === count} onClick={() => {
        setSize(count)
        setRan(false)
      }}>{count} 件商品</button>)}
    </div>}
    {stage === 'compare' && <div className="lesson-controls algorithm-controls" role="group" aria-label="查找任务">
      {tasks.map(({ value, label }) => <button type="button" key={value} aria-pressed={task === value} onClick={() => {
        setTask(value)
        setRan(false)
      }}>{label}</button>)}
    </div>}
    <p>{task === 'one' ? '订单商品编号为 1。' : `每批订单的三个商品编号是 1、${size}、${size + 1}。`}</p>
    <div className="lesson-controls"><button type="button" onClick={() => setRan(true)}>运行查找</button></div>
    <div role="status" aria-atomic="true">
      {scanned ? <div className="lesson-trace">
        <div role="group" aria-label="逐条找">
          <strong>逐条找</strong>
          <dl>
            <div className="lesson-experiment-primary"><dt>逐条比较</dt><dd>{scanned.comparisons} 次</dd></div>
            <div><dt>首批结果</dt><dd>{scanned.names.slice(0, 3).join('、')}</dd></div>
            {indexed && <div><dt>额外索引</dt><dd>0 项</dd></div>}
          </dl>
        </div>
        {indexed && <div role="group" aria-label="先建表再查">
          <strong>先建表再查</strong>
          <dl>
            <div className="lesson-experiment-primary"><dt>建表写入 / 按编号查</dt><dd>{indexed.entries} 次 / {indexed.lookups} 次</dd></div>
            <div><dt>首批结果</dt><dd>{indexed.names.slice(0, 3).join('、')}</dd></div>
            <div><dt>额外索引</dt><dd>{indexed.entries} 项</dd></div>
          </dl>
        </div>}
      </div> : <p>等待查找</p>}
    </div>
  </section>
}
