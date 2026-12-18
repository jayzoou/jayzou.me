import './branches.css'

export type Point<T extends string | number> = {
  id: T
  parent?: T
  x: number
  depth: number
  state?: 'active' | 'waiting' | 'visited' | 'excluded' | 'error'
  badge?: number
  label?: string
  caption?: string
}

type PlotProps<T extends string | number> = {
  label: string
  points: Point<T>[]
  choose?: (id: T) => void
  round?: boolean
  returning?: T
}

export default function TreePlot<T extends string | number>({ label, points, choose, round, returning }: PlotProps<T>) {
  const depth = Math.max(2, ...points.map(p => p.depth))
  const nodes = new Map(points.map(p => [p.id, p]))
  return <div className="at-plot" role="group" aria-label={label} data-round={round} data-tall={depth > 2}>
    <div className="at-canvas" style={{ height: 'calc(var(--rise) * '+depth+')' }}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {points.map(p => {
          const from = p.parent === undefined ? undefined : nodes.get(p.parent)
          if (!from) return null
          const up = returning === p.id
          const [a,b] = up ? [p,from] : [from,p]
          return <line key={p.id} x1={a.x} y1={100*a.depth/depth} x2={b.x} y2={100*b.depth/depth}
            data-state={up ? 'return' : p.state} vectorEffect="non-scaling-stroke"/>
        })}
      </svg>
      {points.map(p => {
        const style = { left: p.x+'%', top: 100*p.depth/depth+'%' }
        const left = p.parent !== undefined && p.x < (nodes.get(p.parent)?.x ?? p.x)
        const content = <>{p.caption ?? p.id}{p.badge !== undefined && <b data-left={left} aria-hidden="true">{p.badge}</b>}</>
        return choose
          ? <button key={p.id} style={style} data-state={p.state} aria-label={p.label}
              aria-current={p.state === 'active' ? 'step' : undefined} onClick={() => choose(p.id)}>{content}</button>
          : <span key={p.id} style={style} data-state={p.state}>{content}</span>
      })}
    </div>
  </div>
}
