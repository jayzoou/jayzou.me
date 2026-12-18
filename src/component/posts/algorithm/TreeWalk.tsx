import { useContext, useState, type ReactNode } from 'react'
import { PassageTree, SodaTree } from '../dom/LiveTree'
import { useDomEntry, type Selection } from '../dom/route'
import ContentReveal from '../../ContentReveal'
import { lessonMode } from '../event-loop/lessonMode'
import { Lab, Pick, Slider } from './Kit'
import { Player, Source } from './Lesson'
import { usePlayer } from './usePlayer'
import TreePlot, { type Point } from './TreePlot'
import { walks, type Method } from './walkTrace'

const methods = Object.keys(walks) as Method[]
const sources = ['示例网页', '这篇文章', '汽水订单'] as const

function Pending({ method, step }: { method: Method; step: number }) {
  const { frames, order } = walks[method]
  return <div className="at-line">
    <span>{method === '深度优先' ? '栈顶在右' : '队首在左'}</span>
    <div>{step === order.length ? '空' : frames[step].map(id =>
      <b key={id} data-first={id === order[step]}>{id}</b>
    )}</div>
  </div>
}

type WalkProps = { children: ReactNode; intro: string; passage: ReactNode }

export default function TreeWalk(props: WalkProps) {
  const entry = useDomEntry()
  const key = !entry || entry === 'article' ? entry : [entry.amount, entry.mode, entry.step].join('-')
  return <WalkLab {...props} entry={entry} key={key}/>
}

function WalkLab({ children, intro, passage, entry }: WalkProps & { entry?: Selection | 'article' }) {
  const reading = useContext(lessonMode) === 'read'
  const [source, show] = useState<typeof sources[number]>(entry === 'article' ? '这篇文章' : entry ? '汽水订单' : '示例网页')
  const [soda, saveSoda] = useState(entry === 'article' ? undefined : entry)
  const [article, saveArticle] = useState<Selection>()
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  const [method, select] = useState<Method>('深度优先')
  const { order, nodes, frames } = walks[method]
  const player = usePlayer(order.length, 2)
  const { index, go, hint, done } = player
  const live = source === '汽水订单' ? soda : source === '这篇文章' ? article : undefined
  const breadth = method === '广度优先'
  const visited = order.slice(0,index)
  const current = visited.at(-1)
  const points: Point<string>[] = nodes.map(node => {
    const number = visited.indexOf(node.id)+1
    return {
      ...node, badge: number || undefined,
      state: current === node.id ? 'active' : number ? 'visited' : frames[index].includes(node.id) ? 'waiting' : undefined,
    }
  })

  function choose(id: string) {
    if (id === order[index]) go(index+1)
    else if (visited.includes(id)) go(index,'已经访问过 '+id+' 了。')
    else go(index, breadth ? '先看同层的节点，从队首取。' : '先走完眼前的分支，从栈顶取。')
  }

  const usingQueue = live ? live.mode === 'bfs' : breadth
  const started = live?.step ?? index
  return <>
    <div id="walk-passage" ref={setRoot} hidden={!reading && source !== '这篇文章'}>{passage}</div>
    <Lab title="DOM 遍历">
      <Pick label="遍历对象" options={sources} value={source} change={value => {
        if (source === value) return
        go(index)
        show(value)
      }}/>
      {source === '这篇文章' && !reading && root && <PassageTree root={root} seed={article} onVisit={saveArticle}/>}
      {source === '汽水订单' && <SodaTree source="tree" seed={soda} onVisit={saveSoda}/>}
      {source === '示例网页' && <>
        <Pick label="遍历方式" options={methods} value={method} change={value => { select(value); go(index) }}/>
        <TreePlot label="点下一个元素" points={points} choose={done ? undefined : choose}/>
        <Player player={player} next="走一步"/>
        <div className="ax-status at-status" role="status">
          <strong>{done ? '六个元素都走完了' : !current ? '从根节点开始' : '刚读完 '+current+'，下一站呢？'}</strong>
          {hint || (done ? '切换走法，看看第 3 个是谁。' : breadth ? '点下一个节点，先走完同一层。' : '点下一个节点，先走完当前分支。')}
        </div>
        <Pending method={method} step={index}/>
        <div className="at-order" aria-label="访问顺序">{visited.join(' → ') || '还没开始'}</div>
      </>}
    </Lab>
    <Source intro={intro} line={usingQueue ? (started ? 14 : 12) : (started ? 4 : 2)}>{children}</Source>
  </>
}

export function WalkCompare() {
  const [step, change] = useState(3)
  return <Lab title="同步对照两种顺序">
    <Slider label="走到第几步" value={step} min={0} max={walks['深度优先'].order.length} change={change}/>
    {methods.map(method => {
      const { order } = walks[method]
      return <div className="at-compare" key={method} role="group" aria-label={method}>
        <div className="al-caption">{method}<span>{step ? '刚读完 '+order[step-1] : '还没开始'}</span></div>
        <div className="at-order">{order.slice(0,step).join(' → ') || '—'}</div>
        <Pending method={method} step={step}/>
      </div>
    })}
  </Lab>
}

export function Nearest() {
  const [method, select] = useState<Method>()
  const { order, nodes } = walks[method ?? '深度优先']
  const faults = ['main','logo']
  const stop = order.findIndex(id => faults.includes(id))
  const found = nodes.find(node => node.id === order[stop])
  const path = method ? order.slice(0,stop+1) : []
  const points: Point<string>[] = nodes.map(node => ({
    ...node, state: faults.includes(node.id) ? 'error' : path.includes(node.id) ? 'visited' : undefined,
    badge: path.indexOf(node.id)+1 || undefined,
  }))
  return <Lab title="找最近的错误">
    <TreePlot points={points} label="main 和 logo 有错误"/>
    <div className="ax-status at-status" role="status">
      <strong>{method && found ? '先遇到 '+found.id+'，在第 '+(found.depth+1)+' 层' : '遇到第一个错误就停，怎么走？'}</strong>
      {!method ? '橙色的两个节点都有错，要找最近的。' :
        <ContentReveal key={method} animation="inline">
          {method === '广度优先' ? '对，读完第二层才可能去第三层。' : '还有更近的 main，试试按层走。'}
        </ContentReveal>}
    </div>
    <div className="al-actions ax-decide">
      {methods.map(value => <button key={value} aria-pressed={method === value} onClick={() => select(value)}>{value}</button>)}
    </div>
  </Lab>
}

export function ReadDiagram({ children }: { children: ReactNode }) {
  return useContext(lessonMode) === 'read' ? children : null
}
