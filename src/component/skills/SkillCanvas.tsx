import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { siteMetadata } from '../../content/catalog'
import type { SkillDirection } from '../../content/skillDirections'
import { getSkillDestination, type SkillTopic } from '../../content/skills'
import { curve, getSkillLayout, type Point, type Size } from '../../lib/skillLayout'
import { useSkillCamera } from './useSkillCamera'
import styles from './SkillMap.module.css'

function boxStyle({ x, y, width, height }: Point & Size): CSSProperties {
  return { left: x, top: y, width, minHeight: height }
}

function SkillConnections({ layout, size, compact, topic }: {
  layout: ReturnType<typeof getSkillLayout>; size: Size; compact: boolean; topic?: SkillTopic
}) {
  const { root, branches, branch, topics } = layout
  const { width, height } = size
  const trunkStart = branch ? branch.x - Math.sign(branch.x) * branch.width / 2 : 0
  const lastTopicY = topics.at(-1)?.y ?? 0
  return <svg className={styles.wires} style={{ left: -width / 2, top: -height / 2, width, height }}
    viewBox={`${-width / 2} ${-height / 2} ${width} ${height}`} aria-hidden="true">
    {branches.map(item => <path key={item.id} data-direction={item.id} data-active={item === branch || undefined}
      d={curve(root, item, compact)} />)}
    {branch && <g key={branch.id} data-direction={branch.id} className={styles.branchWires}>
      {compact && <path pathLength="1" d={`M${trunkStart} ${branch.y} Q0 ${branch.y} 0 ${branch.y + 18} V${lastTopicY - 9}`} />}
      {topics.map(item => {
        const innerX = item.x - Math.sign(item.x) * item.width / 2
        const outside = branch.x + Math.sign(branch.x) * branch.width / 2
        const path = compact ? `M0 ${item.y - 9} Q0 ${item.y} ${innerX} ${item.y}`
          : curve({ x: outside, y: branch.y }, { x: innerX, y: item.y }, false)
        return <path key={item.id} pathLength="1" data-selected={item.id === topic?.id || undefined} d={path} />
      })}
    </g>}
  </svg>
}

export default function SkillCanvas({ direction, topic, select }: {
  direction?: SkillDirection; topic?: SkillTopic; select: (id?: string) => void
}) {
  const viewport = useRef<HTMLDivElement>(null)
  const world = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<Size>({ width: 0, height: 0 })
  const [touchPan, setTouchPan] = useState(false)
  const compact = size.width < 700
  const layout = useMemo(() => getSkillLayout(direction, compact), [direction, compact])
  const activeBranch = layout.branch
  const camera = useSkillCamera(viewport, world, size, layout.bounds, compact, touchPan)

  useEffect(() => {
    const element = viewport.current
    if (!element) return
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = element
      setSize(current => current.width === width && current.height === height ? current : { width, height })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return <div className={styles.canvas}>
    <div className={styles.canvasToolbar} aria-label="画布操作" role="group">
      <button type="button" aria-label="缩小图谱" disabled={camera.scale <= camera.minScale} onClick={() => camera.zoomBy(.8)}>−</button>
      <span className={styles.scale} aria-label="缩放比例">{Math.round(camera.scale * 100)}%</span>
      <button type="button" aria-label="放大图谱" disabled={camera.scale >= camera.maxScale} onClick={() => camera.zoomBy(1.25)}>+</button>
      <button type="button" onClick={() => camera.fit()}>适应画布</button>
      <button className={styles.touchControl} type="button" aria-pressed={touchPan} onClick={() => setTouchPan(current => !current)}>触屏手势</button>
    </div>
    <div className={styles.stage} ref={viewport} role="region" aria-label="技能图谱画布" aria-describedby="skill-map-controls"
      tabIndex={0} data-touch-pan={touchPan || undefined}
      onPointerDown={camera.pointerDown} onPointerMove={camera.pointerMove} onPointerUp={camera.pointerEnd}
      onPointerCancel={camera.pointerEnd} onLostPointerCapture={camera.pointerEnd}
      onClickCapture={event => {
        if (event.detail && camera.suppressClick.current) {
          event.preventDefault()
          event.stopPropagation()
        }
      }} onFocusCapture={event => {
        if (!(event.target instanceof HTMLButtonElement) || !event.target.matches(':focus-visible')) return
        const node = event.target.getBoundingClientRect()
        const stage = event.currentTarget.getBoundingClientRect()
        if (node.left < stage.left || node.right > stage.right || node.top < stage.top || node.bottom > stage.bottom) camera.fit(false)
      }} onKeyDown={event => {
        if (event.target !== event.currentTarget) return
        const steps: Record<string, Point> = {
          ArrowLeft: { x: 40, y: 0 }, ArrowRight: { x: -40, y: 0 },
          ArrowUp: { x: 0, y: 40 }, ArrowDown: { x: 0, y: -40 },
        }
        const step = steps[event.key]
        if (!step) return
        event.preventDefault()
        camera.panBy(step)
      }}>
      <div className={styles.world} ref={world} hidden={!size.width}>
        <SkillConnections layout={layout} size={size} compact={compact} topic={topic} />
        <span className={styles.root} style={boxStyle(layout.root)}>{siteMetadata.name}</span>
        {layout.branches.map(branch => <button type="button" className={styles.branch} key={branch.id}
          style={boxStyle(branch)} data-direction={branch.id} aria-expanded={direction?.id === branch.id}
          onClick={() => select(direction?.id === branch.id ? undefined : branch.id)}>
          {branch.label}
        </button>)}
        {activeBranch && layout.topics.map((item, index) => {
          const destination = getSkillDestination(item)
          const style = {
            ...boxStyle(item),
            '--open-x': `${(activeBranch.x - item.x) * .18}px`,
            '--open-y': `${(activeBranch.y - item.y) * .18}px`,
            animationDelay: `${Math.min(index, 6) * 24}ms`,
          }
          return <button type="button" className={styles.topic} key={item.id} data-direction={direction?.id}
            style={style}
            aria-pressed={item.id === topic?.id} onClick={() => select(item.id)}>
            {item.label}{destination && <span className={styles.topicMark} aria-hidden="true">▤</span>}
          </button>
        })}
      </div>
    </div>
    <p id="skill-map-controls" className={styles.canvasHint}>
      <span className={styles.mouseHint}>拖动平移 · Ctrl / ⌘ + 滚轮缩放</span>
      <span className={styles.touchHint}>{touchPan ? '单指拖动 · 双指缩放' : '开启触屏手势可拖动和双指缩放'}</span>
      <span className="sr-only">画布获得焦点后，可用方向键平移。</span>
    </p>
  </div>
}
