import { useState } from 'react'
import { Lab, Pick, Slider } from './Kit'
import { count } from './count'

const sizes = [4, 8, 16, 100, 1000, 10000]
const batches = [1, 2, 5, 10, 20, 50, 100]
const queries = [1, 2, 3, 10, 100, 1000, 10000]

export default function LookupCost() {
  const [n, size] = useState(8)
  const [m, orders] = useState(3)
  const [k, repeat] = useState(1)
  const [edits, change] = useState(false)
  const writes = n + (edits ? k - 1 : 0)
  // Repeat first, last, absent, including a possible partial triple.
  const perBatch = Math.floor(m / 3) * (1 + 2 * n) + [0, 1, 1 + n][m % 3]
  return <Lab title="索引值得建吗">
    <div className="al-actions">
      <button onClick={() => { orders(1); repeat(1) }}>只查第一件</button>
      <button onClick={() => { orders(3); repeat(10) }}>查十批订单</button>
    </div>
    <Slider label="商品数量" values={sizes} value={n} change={size} />
    <Slider label="每批订单" values={queries} value={m} change={orders} />
    <Slider label="查询批次" values={batches} value={k} change={repeat} />
    <div className="al-note">每批依次找第一件、最后一件、缺货商品，循环到这一批结束。</div>
    {k > 1 && <Pick label="商品表更新" options={['商品不变', '每批之间改一项'] as const} value={edits ? '每批之间改一项' : '商品不变'}
      change={value => change(value === '每批之间改一项')} />}
    <div className="al-versus" role="status">
      <div role="group" aria-label="逐条找">逐条找<b>比较 {count(perBatch * k)} 次</b>额外索引 0 项</div>
      <div role="group" aria-label="先建表再查">先建表再查<b>写 {count(writes)} 次，查 {count(m * k)} 次</b>额外索引 {count(n)} 项</div>
    </div>
    <div className="al-note">两边首批结果&emsp;{['商品 1', '商品 ' + count(n), '找不到商品'].slice(0, m).join('、')}{m > 3 && '…'}</div>
    <div className="al-reading">{m === 1 ? '每批看第一眼就找到了。这里建表反而多了准备工作。'
      : k === 1 ? '如果只用这一批，建表也得先把所有商品读一遍。再多试几批。'
      : edits ? '建表写 ' + count(n) + ' 次，批次之间再同步 ' + (k - 1) + ' 次。索引仍然只占 ' + count(n) + ' 项。'
      : '同一份索引用了 ' + k + ' 批。每批平均分摊 ' + count(n / k) + ' 次写入，查找次数照旧。'}</div>
  </Lab>
}

export function Rename() {
  const [name, rename] = useState('牛奶')
  const [saved, sync] = useState(name)
  const stale = name !== saved
  return <Lab title="索引也会过期">
    <div className="al-versus" role="status">
      <div>商品表 · 02<b>{name}</b></div>
      <div>索引 · 02<b>{saved}</b></div>
    </div>
    <div className="al-actions">
      <button disabled={stale} onClick={() => rename(name === '牛奶' ? '燕麦奶' : '牛奶')}>修改商品名称</button>
      <button disabled={!stale} onClick={() => sync(name)}>同步索引</button>
    </div>
    <div className="al-reading" role="status">{stale ? '名字已经改了，按编号查却还会拿到' + saved + '。' : '两边一致。试试给 02 号商品改名。'}</div>
  </Lab>
}

function search(id: number) {
  let left = 1
  let right = 8
  const steps = []
  while (left <= right) {
    const mid = Math.floor((left + right) / 2)
    steps.push({ left, right, mid })
    if (mid === id) break
    if (mid < id) left = mid + 1
    else right = mid - 1
  }
  return steps
}

export function Ordered() {
  const [id, pick] = useState(7)
  const [step, seek] = useState(0)
  const path = search(id)
  const { left, right, mid } = path[step]
  return <Lab title="有序商品表">
    <div className="al-caption">在有序表里找 {id} 号<span>点数字换目标</span></div>
    <div className="al-sequence">
      {Array.from({ length: 8 }, (_, i) => i + 1).map(n => <button key={n} aria-pressed={n === id}
        data-mid={n === mid} data-out={n < left || n > right} onClick={() => { pick(n); seek(0) }}>{n}</button>)}
    </div>
    <div className="al-reading" role="status">第 {step + 1} 次，看 {mid} 号。{mid === id
      ? '找到了！从头找要比 ' + id + ' 次。' : mid < id ? '太小了，它和左边的都可以排除。' : '太大了，它和右边的都可以排除。'}</div>
    <div className="al-actions"><button onClick={() => seek(mid === id ? 0 : step + 1)}>{mid === id ? '再来一次' : '缩小范围'}</button></div>
  </Lab>
}

const trials = ['数组去重', '两次遍历'] as const
export function Practice() {
  const [trial, choose] = useState<typeof trials[number]>('数组去重')
  const [same, match] = useState(false)
  const [kept, filter] = useState(30)
  return <Lab title="换一道题">
    <Pick label="例子" options={trials} value={trial} change={choose} />
    {trial === '数组去重' ? <>
      <div className="al-sequence" aria-label="待去重的数组">
        {[1, 2, 3, 4].map(n => <span key={n}>{same ? 1 : n}</span>)}
      </div>
      <div className="al-reading" role="status">includes 比较了 {same ? '0 + 1 + 1 + 1 = 3' : '0 + 1 + 2 + 3 = 6'} 次。</div>
      <div className="al-actions"><button onClick={() => match(!same)}>{same ? '换成四个不同的数' : '全部换成 1'}</button></div>
    </> : <>
      <Slider label="筛完剩下" value={kept} min={0} change={filter} />
      <div className="al-reading" role="status">filter 回调 100 次，map 回调 {kept} 次。合计 {100 + kept} 次。</div>
    </>}
  </Lab>
}

export function Halve() {
  const [n, set] = useState(16)
  const steps = [n]
  while (steps[steps.length - 1]) steps.push(Math.floor(steps[steps.length - 1] / 2))
  return <Lab title="每轮减半">
    <Slider label="起点" values={[4, 8, 16, 32, 64, 128]} value={n} change={set} />
    <div className="al-reading" role="status"><strong>{steps.join(' → ')}</strong>循环体执行 {steps.length - 1} 次。</div>
  </Lab>
}
