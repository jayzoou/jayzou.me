import { useState } from 'react'

type Order = { id: string; status: string }
const first: readonly Order[] = [{ id: 'A01', status: '待发货' }, { id: 'A02', status: '待发货' }]
const second: readonly Order[] = [{ id: 'A02', status: '已发货' }, { id: 'A03', status: '待发货' }]
const pages = [first, second, second]
const actions = ['加载第 1 页', '加载第 2 页', '重试第 2 页']

function firstById(records: readonly Order[]) {
  const seen = new Set<string>()
  return records.filter(({ id }) => {
    if (seen.has(id)) return false
    seen.add(id)
    return true
  })
}

function lastById(records: readonly Order[]) {
  const orders = new Map<string, Order>()
  for (const order of records) orders.set(order.id, order)
  return [...orders.values()]
}

export default function DeliveryPages({ stage }: { stage: 'initial' | 'challenge' | 'compare' }) {
  const [loaded, setLoaded] = useState(0)
  const limit = stage === 'initial' ? 2 : pages.length
  const input = pages.slice(0, loaded).flat()
  const results = stage === 'initial' ? [{ title: '直接追加', orders: input }]
    : stage === 'challenge' ? [{ title: 'Set 跳过重复编号', orders: firstById(input) }]
      : [{ title: 'Set 保留先到记录', orders: firstById(input) }, { title: 'Map 更新同编号记录', orders: lastById(input) }]

  return <section className="lesson-panel lesson-experiment" aria-label="分页订单列表">
    <div className="lesson-controls">
      <button type="button" onClick={() => setLoaded(value => value === limit ? 0 : value + 1)}>
        {loaded === limit ? '重跑分页' : actions[loaded]}
      </button>
    </div>
    <div role="status" aria-atomic="true">
      {loaded > 0 && <p>刚收到 {pages[loaded - 1].map(({ id, status }) => `${id}（${status}）`).join('、')}。</p>}
      <div className="lesson-trace">
        {results.map(({ title, orders }) => <div key={title} role="group" aria-label={title}>
          <strong>{title}</strong>
          <dl>
            {stage !== 'initial' && <div className={stage === 'compare' ? 'lesson-experiment-primary' : undefined}>
              <dt>A02 的状态</dt><dd>{orders.find(order => order.id === 'A02')?.status ?? '尚未加载'}</dd>
            </div>}
            <div><dt>列表条数</dt><dd>{orders.length} 条</dd></div>
            <div><dt>列表内容</dt><dd>{orders.length ? <ul className="algorithm-order-list">
              {orders.map(({ id, status }, index) => <li key={`${id}-${index}`}>{id} {status}</li>)}
            </ul> : '尚未加载'}</dd></div>
          </dl>
        </div>)}
      </div>
    </div>
  </section>
}
