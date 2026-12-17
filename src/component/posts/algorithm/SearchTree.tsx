import { useState, type ReactNode } from 'react'
import { Lab, Pick, Slider } from './Kit'
import { Player, Source } from './Lesson'
import { usePlayer } from './usePlayer'
import TreePlot, { type Point } from './TreePlot'
import { buildTree, orders } from './searchModel'

type Order = keyof typeof orders
const shapes = Object.keys(orders) as Order[]

export default function SearchTree({ children, intro }: { children: ReactNode; intro: string }) {
  const [shape, select] = useState<Order>('从中间开始')
  const [target, change] = useState(7)
  const { points, height, search } = buildTree(orders[shape])
  const path = search(target)
  const player = usePlayer(path.length, 1)
  const { index, done, hint, go } = player
  const seen = path.slice(0,index)
  const current = seen.at(-1)
  const found = target === current
  const side = current !== undefined && target < current ? '左' : '右'
  const plot: Point<number>[] = points.map(node => {
    const keep = seen.every(n => target < n ? node.id < n : target > n && node.id > n)
    return {
      ...node, state: node.id === current ? (found ? 'visited' : 'active')
        : seen.includes(node.id) ? 'waiting' : !keep ? 'excluded' : undefined,
    }
  })

  function choose(id: number) {
    if (id === path[index]) go(index+1)
    else if (!current) go(index,'从最上面的根节点开始。')
    else if (id === target) go(index,'一次只能走一层，先找通向它的孩子。')
    else go(index, target+(side === '左' ? ' 小于 ' : ' 大于 ')+current+'，往'+side+'走一层。')
  }

  return <>
    <Lab title="查找数字">
      <Pick label="插入顺序" options={shapes} value={shape} change={value => { select(value); go(1) }}/>
      <TreePlot round label="二叉搜索树" points={plot} choose={done ? undefined : choose}/>
      <div className="ax-status at-status" role="status">
        <strong>{done ? (found ? '找到 '+target : '没有 '+target)+'，看了 '+index+' 个数'
          : '找 '+target+' · '+(current ? '现在看 '+current : '从根开始')}</strong>
        {hint || (done ? found ? '换个插入顺序，再找同一个数。' : current+' 的'+side+'边是空的，可以插在这里。'
          : current ? '点下一站，左边还是右边？' : '点最上面的数字。')}
      </div>
      <Player player={player}/>
      <Slider label="要找的数" value={target} min={0} max={8} change={value => { change(value); go(1) }}/>
      <div className="at-line"><span>树高 {height} 层</span><div>{index ? '已看 '+seen.join(' → ') : '还没开始'}</div></div>
    </Lab>
    <Source intro={intro} line={done ? found ? 3 : 6 : index ? 4 : 2}>{children}</Source>
  </>
}

export function InsertTree() {
  const [order, insert] = useState<number[]>([])
  const [count, read] = useState(0)
  const { points, sorted, height, search } = buildTree(order)
  const latest = order.at(-1)
  const path = latest ? search(latest) : []
  const plot: Point<number>[] = points.map(node => ({
    ...node, state: count ? node.id === sorted[count-1] ? 'active' : sorted.indexOf(node.id) < count ? 'visited' : undefined
      : node.id === latest ? 'active' : path.includes(node.id) ? 'waiting' : undefined,
  }))
  function update(values: number[]) {
    insert(values)
    read(0)
  }
  return <Lab title="插入数字">
    <div className="at-numbers">
      {orders['从小到大'].map(value =>
        <button key={value} disabled={order.includes(value)} onClick={() => update([...order,value])}>{value}</button>)}
    </div>
    {latest ? <TreePlot label="自己搭的树" points={plot} round/> :
      <div className="at-empty">点一个数，让它成为根节点。</div>}
    <div role="status" className="ax-status at-status">
      <strong>树高 {height} 层{count ? ' · 第 '+count+' 个读到 '+sorted[count-1]
          : latest ? ' · 找 '+latest+' 要看 '+path.length+' 个数' : ''}</strong>
      {order.length ? '插入顺序　'+order.join('、') : '每个数字只能插一次。'}
    </div>
    <div className="al-actions ax-decide">
      <button onClick={() => update(orders['从中间开始'])}>从中间开始</button>
      <button disabled={!latest} onClick={() => update(order.slice(0,-1))}>撤销</button>
      <button disabled={!latest} onClick={() => update([])}>清空</button>
    </div>
    <div className="at-line at-read">
      <button disabled={!latest} onClick={() => read(count === sorted.length ? 0 : count+1)}>
        {count && count === sorted.length ? '重新读' : count ? '读下一个' : '中序遍历'}
      </button>
      <div aria-live="polite">{count ? sorted.slice(0,count).join(' → ') : '左子树 → 根 → 右子树'}</div>
    </div>
  </Lab>
}

export function Bounds() {
  const [choice, set] = useState<number>()
  const points: Point<number | string>[] = [
    { id: 4, x: 50, depth: 0, state: 'waiting' },
    { id: 2, x: 30, parent: 4, depth: 1, state: 'waiting' },
    { id: 6, x: 70, parent: 4, depth: 1 },
    { id: choice ?? '?', x: 48, parent: 2, depth: 2, state: !choice ? 'active' : choice === 3 ? 'visited' : 'error' },
  ]
  return <Lab title="祖先留下的范围">
    <TreePlot points={points} label="4 的左边，2 的右边" round/>
    <div role="status" className="ax-status at-status">
      <strong>{choice ? '放入 '+choice+(choice === 3 ? '，位置正确' : '，位置不对') : '2 的右边，能放哪个数？'}</strong>
      {!choice ? '试着把数字放进问号的位置。' : choice === 3 ? '3 比 2 大，又比 4 小。'
        : choice === 5 ? '5 比 2 大，却跑到了 4 的左边。' : '1 比 2 小，应该放在 2 的左边。'}
    </div>
    <div className="al-actions ax-decide">{[1,3,5].map(value =>
      <button key={value} aria-pressed={choice === value} onClick={() => set(value)}>放入 {value}</button>
    )}</div>
  </Lab>
}
