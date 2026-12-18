import { useLayoutEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Pause, Play, RotateCcw } from 'lucide-react'
import TreePlot, { type Point } from '../algorithm/TreePlot'
import { traceTree } from '../algorithm/walkTrace'
import { usePlayer } from '../algorithm/usePlayer'
import { readElements, type ElementNode } from './model'
import { rememberVisit, sodaLink, type Selection, type WalkMode } from './route'
import './tree.css'

interface Props {
  root: HTMLElement
  source: 'click' | 'tree' | 'article'
  seed?: Selection
  onVisit?: (selection: Selection) => void
}

const modes = [
  ['inspect', '观察元素'], ['dfs', '深度优先'], ['bfs', '广度优先'],
] as const

function useElements(root: HTMLElement) {
  const [snapshot, show] = useState<{ items: ElementNode[]; change?: string }>({ items: [] })
  useLayoutEffect(() => {
    function refresh() {
      const items = readElements(root)
      const count = items.find(n => n.name === 'b')
      show(previous => {
        const old = previous.items.find(n => n.element === count?.element)
        const change = old && count && old.text !== count.text ? old.text + ' → ' + count.text : undefined
        return { items, change }
      })
    }
    refresh()
    const observer = new MutationObserver(refresh)
    observer.observe(root, { subtree: true, childList: true, characterData: true })
    return () => observer.disconnect()
  }, [root])
  return snapshot
}

function useHighlight(element?: HTMLElement) {
  const [size, update] = useState('')
  useLayoutEffect(() => {
    if (!element) return
    function measure(target: HTMLElement) {
      const rect = target.getBoundingClientRect()
      update(Math.round(rect.width) + ' × ' + Math.round(rect.height) + ' px')
    }
    element.classList.add('dt-lit')
    measure(element)
    const observer = new ResizeObserver(() => measure(element))
    observer.observe(element)
    return () => {
      observer.disconnect()
      element.classList.remove('dt-lit')
    }
  }, [element])
  return size
}

export default function Inspector(props: Props) {
  const snapshot = useElements(props.root)
  return snapshot.items.length > 0 && <Panel {...props} {...snapshot} />
}

function Panel({ root, source, seed, onVisit, items, change }: Props & { items: ElementNode[]; change?: string }) {
  const [mode, select] = useState<WalkMode>(seed?.mode ?? (source === 'click' ? 'inspect' : 'dfs'))
  const [picked, pick] = useState(String(seed?.step || 3))
  const inspecting = mode === 'inspect'
  const breadth = mode === 'bfs'
  const { order, nodes, frames } = useMemo(() => traceTree(items, breadth), [items, breadth])
  const player = usePlayer(order.length, Math.min(seed?.step ?? 3, order.length), 1500)
  const { go, playing, toggle } = player
  const index = Math.min(player.index, order.length)
  const visited = order.slice(0, index)
  const current = inspecting ? picked : visited.at(-1)
  const active = nodes.find(n => n.id === current)
  const size = useHighlight(active?.element)
  const name = (id: string) => nodes.find(n => n.id === id)?.name
  const count = nodes.find(n => n.name === 'b')
  const amount = Number(count?.text)
  const number = count && Number.isInteger(amount) && amount > 0 && amount < 100 ? amount : 4
  const article = source === 'article'
  const step = inspecting ? order.indexOf(picked) + 1 : index

  useLayoutEffect(() => {
    onVisit?.({ amount: number, mode, step })
  }, [number, mode, step, onVisit])

  useLayoutEffect(() => {
    // Keep the inspected original and its tree together when opening near the footer.
    const anchor = source === 'tree' ? root.closest('.algo') ?? root : root
    const top = anchor.getBoundingClientRect().top
    if (top < 56 || top > window.innerHeight * .32) {
      anchor.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
    }
  }, [root, source])

  useLayoutEffect(() => {
    function locate(event: MouseEvent) {
      const item = items.find(n => n.element === event.target)
      if (!item) return
      const id = item.name === 'button' && count ? count.id : item.id
      pick(id)
      if (inspecting) go(index)
      else go(order.indexOf(id) + 1)
    }
    root.addEventListener('click', locate)
    return () => root.removeEventListener('click', locate)
  }, [root, items, count, go, inspecting, index, order])

  function switchMode(next: WalkMode) {
    if (mode === next) return
    if (next === 'inspect') pick(current ?? '1')
    // Inspect uses document order. Keep the visit number fixed across strategies.
    go(step)
    select(next)
  }
  const points: Point<string>[] = nodes.map(node => {
    const at = visited.indexOf(node.id)
    return {
      ...node,
      caption: node.name === 'b' ? 'b · ' + node.text : node.name,
      label: node.name,
      state: current === node.id ? 'active' : inspecting ? undefined :
        at >= 0 ? 'visited' : frames[index].includes(node.id) ? 'waiting' : undefined,
      badge: inspecting || at < 0 ? undefined : at + 1,
    }
  })
  const hint = !index ? '从最外层的 div 开始。' :
    index === 3 ? (breadth ?
      (article ? '先读同层的第二段，再进段落里面。' : '先读同层的按钮，再进 span 看数字。') :
      (article ? '先进入第一段，读到加粗的文字。' : '先进入 span，读到数字，再回头找按钮。')) :
    index === order.length ? '走完了。换一种走法，比较第 3 步。' :
    '下一站是 ' + name(order[index]) + (breadth ? '，从队首取。' : '，从栈顶取。')
  const method = breadth ? 'bfs' : 'dfs'
  const selection = { amount: number, mode, step }
  const link = article ? sodaLink('click', { amount: 4, mode: method, step: 3 }) :
    source === 'click' ? sodaLink('tree', { ...selection, mode: method }) : sodaLink('click', selection)
  return <div className="dt-panel" role="group" aria-label="真实 DOM 树">
    <div className="dt-modes" role="group" aria-label="观察与遍历">
      {modes.map(([value, label]) => <button key={value} aria-pressed={mode === value}
        onClick={() => switchMode(value)}>{label}</button>)}
    </div>
    <div className="dt-work">
      <div className="dt-map">
        <TreePlot label="选择真实元素" points={points}
          choose={id => inspecting ? pick(id) : go(order.indexOf(id) + 1)}/>
      </div>
      <div className="dt-readout">
        <div className="dt-facts" role="status">
          {active ? <>
            <code>{'<' + active.element.localName + '>'}{active.element.children.length ? '…' : active.text}{'</' + active.element.localName + '>'}</code>
            <div>{active.parent ? '父元素 ' + name(active.parent) : '局部根元素'} · {size}</div>
            {inspecting && active.element.children.length > 0 && <span>{active.text}</span>}
          </> : <span>还没访问元素</span>}
        </div>
        {inspecting ? <div className="dt-tip">
          {article ? '点一个节点，看看上面哪段文字亮了。' :
            active?.name === 'b' ? change ? change + '，文字变了，还是同一个 b 元素。' : '加一罐，看看 b 里的数字怎么变。' :
              '点树里的节点，看看商品行的哪一处亮了。'}
        </div> : <>
          <div className="dt-progress">
            <span>{breadth ? 'BFS' : 'DFS'} · {index} / {order.length}</span>
            <span>{visited.map(name).join(' → ') || '等待开始'}</span>
          </div>
          <div className="dt-pending">
            <span>{breadth ? '队首在左' : '栈顶在右'}</span>
            <div>{frames[index].length ? frames[index].map(id =>
              <b key={id} data-next={order[index] === id}>{name(id)}</b>) : '空'}</div>
          </div>
          <div className="dt-controls">
            <button disabled={!index} onClick={() => go(index - 1)}>上一步</button>
            <button onClick={() => go(index === order.length ? 0 : index + 1)}>{index === order.length ? '再来一次' : '走一步'}</button>
            <button onClick={toggle}>{playing ? <Pause size={13}/> : <Play size={13}/>}{playing ? '暂停' : index === order.length ? '重播' : '自动'}</button>
            <button aria-label="重置" onClick={() => go(0)}><RotateCcw size={15}/></button>
          </div>
          <div className="dt-tip">{hint}</div>
        </>}
      </div>
    </div>
    <div className="dt-bottom">
      <span><span>局部 DOM · </span>{items.length} 个元素</span>
      <Link to={link} onClick={() => rememberVisit(source, selection)}>
        {article ? '拆开汽水的数字' : source === 'click' ? '带到树遍历实验' : '回到点击专题'} <ArrowRight size={14}/>
      </Link>
    </div>
  </div>
}
