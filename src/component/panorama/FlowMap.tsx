import { Fragment, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { autoUpdate, flip, limitShift, offset, shift, useFloating } from '@floating-ui/react-dom'
import styles from './FlowMap.module.css'

export type Lane = { id: string; title: string; subtitle: string; color: string; icon: ReactNode; group?: string; empty?: string }
export type Stop = { id: string; column: number; lane: string; caption: string; detail: string; anchor?: string; separate?: boolean; connection?: string }
export type Branch = { from:string; to:string; label:string; back?:boolean }
type Edge = { path: string; x: number; y: number }

// Routes are authored on a fixed grid. Elbows stay in the gap between columns.
function connect(a: DOMRect, b: DOMRect, origin: DOMRect): Edge {
  const x = a.left - origin.left + a.width / 2
  const y = a.top - origin.top + a.height / 2
  const end = b.top - origin.top + b.height / 2
  if (Math.abs(b.left - a.left) < 2) {
    const startY = (end > y ? a.bottom : a.top) - origin.top
    const endY = (end > y ? b.top - 3 : b.bottom + 3) - origin.top
    return { path: `M${x} ${startY}V${endY}`, x, y: (startY + endY) / 2 }
  }
  const left = a.right - origin.left
  const right = b.left - origin.left
  const mid = (left + right) / 2
  const d = Math.sign(end - y) * 6
  const path = d === 0 ? `M${left} ${y}H${right - 3}`
    : `M${left} ${y}H${mid - 6}q6 0 6 ${d}V${end - d}q0 ${d} 6 ${d}H${right - 3}`
  return { path, x: mid, y: (y + end) / 2 }
}

function Nearby({ anchor, children }: { anchor: HTMLElement; children: ReactNode }) {
  const { refs, floatingStyles, isPositioned, placement } = useFloating({
    elements: { reference: anchor }, whileElementsMounted: autoUpdate,
    placement: 'right', middleware: [offset(15), flip({ crossAxis: false, padding: 12 }),
      shift({ padding: 12, limiter: limitShift() })],
  })
  return <div ref={refs.setFloating} className={styles.nearby} data-side={placement}
    style={{ ...floatingStyles, visibility: isPositioned ? 'visible' : 'hidden' }}>{children}</div>
}

export default function FlowMap({ lanes, nodes, cursor, active, branches, progress, onPick, children }: {
  branches?: Branch[]; progress?: Record<string,'done'|'error'>
  lanes: Lane[]; nodes: Stop[]; cursor?: string; active?: string
  onPick: (id?: string, connection?: boolean) => void; children?: ReactNode
}) {
  const marker = useId().replace(/:/g, '')
  const map = useRef<HTMLDivElement>(null)
  const [layer, setLayer] = useState('')
  const [edges, setEdges] = useState<Edge[]>([])
  const [links, setLinks] = useState<(Edge & Branch)[]>([])
  const [small, setSmall] = useState(false)
  const [anchor, setAnchor] = useState<HTMLElement>()
  const focus = nodes.find(n => n.id === active)
  const sequence = nodes.map(n => n.id).join(',')
  useEffect(() => {
    const el = map.current
    if (!el) return
    const measure = () => {
      const narrow = el.clientWidth < 760
      setSmall(narrow)
      const buttons = Array.from(el.querySelectorAll<HTMLElement>('[data-stop]'))
      setAnchor(buttons.find(b => b.dataset.stop === active))
      if (narrow) return
      const rect = el.getBoundingClientRect()
      const boxes = buttons.sort((a,b) => Number(a.dataset.order) - Number(b.dataset.order)).map(b => b.getBoundingClientRect())
      setEdges(boxes.slice(1).map((box, i) => connect(boxes[i], box, rect)))
      setLinks((branches ?? []).flatMap(link => {
        const from = boxes[buttons.findIndex(b => b.dataset.stop === link.from)]
        const to = boxes[buttons.findIndex(b => b.dataset.stop === link.to)]
        if (!from || !to) return []
        if (!link.back) return [{ ...link, ...connect(from, to, rect) }]
        const x = from.right - rect.left + 14
        const y = to.top - rect.top - 10
        const target = to.left - rect.left + to.width * .7
        const start = from.top - rect.top + from.height / 2
        return [{ ...link, x, y:(start+y)/2,
          path:'M'+(x-14)+' '+start+'H'+x+'V'+y+'H'+target+'V'+(y+7) }]
      }))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    el.querySelectorAll('[data-stop]').forEach(b => observer.observe(b))
    return () => observer.disconnect()
  }, [sequence, active, branches])
  const pick = (id: string, link = false) => {
    setLayer('')
    onPick(id === active && !link ? undefined : id, link)
  }
  return <div ref={map} data-flow-map="" className={styles.map} onClick={event => {
    if (!(event.target as Element).closest('button, a, [data-detail]')) onPick()
  }}>
    {lanes.map((lane, row) => {
      const selected = lane.id === layer
      const here = nodes.filter(n => n.lane === lane.id)
      return <Fragment key={lane.id}>
        <div className={styles.lane} data-active={selected} data-group={lane.group
          ? lanes[row - 1]?.group === lane.group ? 'end' : 'start' : undefined}
          style={{ '--tint': lane.color } as CSSProperties}>
          <button className={styles.laneName} aria-pressed={selected} onClick={() => {
            onPick(); setLayer(selected ? '' : lane.id)
          }}>{lane.icon}<span>{lane.title}<small>{lane.subtitle}</small></span></button>
          <div className={styles.cells}>
            {!here.length && <span className={styles.empty}>{lane.empty}</span>}
            {here.map(node => {
              const index = nodes.indexOf(node)
              return <button key={node.id} id={node.anchor} className={styles.stop} type="button" data-stop={node.id} data-progress={progress?.[node.id]} data-order={index}
                aria-current={node.id === cursor ? 'step' : undefined}
                style={{ gridColumn: node.column + 1 }} data-faded={!!layer && !selected}
                aria-expanded={node.id === active} onClick={() => pick(node.id)}>
                <span className={styles.number}>{index + 1}</span>
                <span>{node.caption}<small>{node.detail}</small></span>
              </button>
            })}
          </div>
        </div>
        {small && focus?.lane === lane.id && <div className={styles.inline}>{children}</div>}
      </Fragment>
    })}
    {!small && <svg aria-hidden="true" className={styles.wires}>
      <defs><marker id={marker} markerWidth="6" markerHeight="6" orient="auto" refX="5" refY="3">
        <path d="M0 0L5 3L0 6" stroke="currentColor" fill="none" />
      </marker></defs>
      {edges.map(({ path }, i) => nodes[i+1]?.separate ? null : <path key={i} d={path} fill="none" stroke="currentColor"
        data-current={!!cursor && nodes[i+1]?.id === cursor} data-hot={!!active && (nodes[i]?.id === active || nodes[i+1]?.id === active)} markerEnd={`url(#${marker})`} />)}
      {links.map(link => <path key={link.label} d={link.path} fill="none" stroke="currentColor"
        strokeDasharray={link.back ? '5 3' : undefined} data-current={cursor === link.to}
        data-hot={link.from === active || link.to === active} markerEnd={`url(#${marker})`}/>)}
    </svg>}
    {(small ? branches : links)?.map((link,i) => <button key={link.label} type="button"
      className={small ? styles.branch : styles.wire}
      style={small ? undefined : { left:links[i]?.x, top:links[i]?.y }}
      aria-label={'连线 · ' + link.label} onClick={() => pick(link.to,true)}>
      <span>{link.label}</span></button>)}
    {!small && edges.map(({ x, y }, i) => {
      const node = nodes[i]
      if (nodes[i+1]?.separate || !node?.connection) return null
      return <button className={styles.wire} key={node.id} type="button" style={{ left: x, top: y }}
        aria-label={'连线 · ' + node.connection} onClick={() => pick(node.id, true)}>
        <span>{node.connection}</span>
      </button>
    })}
    {!small && focus && anchor && anchor.dataset.stop === active && <Nearby key={active} anchor={anchor}>{children}</Nearby>}
  </div>
}
