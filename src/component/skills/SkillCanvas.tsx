import { BookOpen, Maximize, Minus, Plus } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react'
import Button from '../ui/Button'
import { siteMetadata } from '../../content/catalog'
import type { SkillDirection } from '../../content/skillDirections'
import { getSkillDestination, type SkillTopic } from '../../content/skills'
import { curve, getSkillLayout, type Point, type Size } from '../../lib/skillLayout'
import { useSkillCamera } from './useSkillCamera'
import { useExploreTarget } from '../../lib/explore/targets'
import styles from './SkillMap.module.css'

function boxStyle({ x, y, width, height }: Point & Size): CSSProperties {
  return { left: x, top: y, width, minHeight: height }
}

function SkillConnections({ layout, size, direction, topic }: {
  layout: ReturnType<typeof getSkillLayout>; size: Size; direction?: SkillDirection; topic?: SkillTopic
}) {
  const { root, branches, compact } = layout
  const { width, height } = size
  const compactOverview = compact && !direction
  const lowerBranch = branches.find(branch => branch.lower)
  return <svg className={styles.wires} style={{ left: -width / 2, top: -height / 2, width, height }}
    viewBox={`${-width / 2} ${-height / 2} ${width} ${height}`} aria-hidden="true">
    {compact && lowerBranch && <path d={`M0 ${root.y} V${lowerBranch.y - 18}`} />}
    {branches.map(branch => {
      const from = compact && branch.lower ? { x: 0, y: branch.y - 18 } : root
      return <path key={branch.id} data-direction={branch.id} data-active={branch.id === direction?.id || undefined}
        d={curve(from, branch, compact)} />
    })}
    {branches.map(branch => {
      const lastTopic = branch.topics.at(-1)
      if (!lastTopic) return null
      const outerEdge = branch.x + Math.sign(branch.x) * branch.width / 2
      const innerEdge = branch.x - Math.sign(branch.x) * branch.width / 2
      return <g key={branch.id} data-direction={branch.id} className={styles.branchWires}>
        {compact && direction && <path pathLength="1" d={`M${innerEdge} ${branch.y} Q0 ${branch.y} 0 ${branch.y + 18} V${lastTopic.y - 9}`} />}
        {branch.topics.map((item, index) => {
          const innerX = item.x - Math.sign(item.x) * item.width / 2
          const path = compactOverview ? `M${branch.x} ${branch.topics[index - 1]?.y ?? branch.y} V${item.y}`
            : compact ? `M0 ${item.y - 9} Q0 ${item.y} ${innerX} ${item.y}`
              : curve({ x: outerEdge, y: branch.y }, { x: innerX, y: item.y }, false)
          return <path key={item.id} pathLength="1" data-selected={item.id === topic?.id || undefined} d={path} />
        })}
      </g>
    })}
  </svg>
}

export default function SkillCanvas({ viewport, direction, topic, select }: {
  viewport: RefObject<HTMLDivElement | null>
  direction?: SkillDirection; topic?: SkillTopic; select: (id?: string) => void
}) {
  const { publish } = useExploreTarget('skill-connections', '技能图谱画布', viewport)
  const world = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<Size>({ width: 0, height: 0 })
  const [touchPan, setTouchPan] = useState(false)
  const layout = useMemo(() => getSkillLayout(direction, size.width), [direction, size.width])
  const { compact, bounds } = layout
  const camera = useSkillCamera(viewport, world, size, layout.bounds, compact, touchPan, publish)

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
  }, [viewport])

  useEffect(() => {
    const element = viewport.current
    if (compact && direction && element && element.getBoundingClientRect().top < 0) element.scrollIntoView({ block: 'start' })
  }, [compact, direction, viewport])

  return <div className={styles.canvas}>
    <div className={styles.canvasToolbar} aria-label="画布操作" role="group" data-panning={touchPan || undefined}>
      <Button aria-label="缩小图谱" disabled={camera.scale <= camera.minScale} onClick={() => camera.zoomBy(.8)}><Minus size={18} aria-hidden /></Button>
      <output className={styles.scale} aria-label="缩放比例">{Math.round(camera.scale * 100)}%</output>
      <Button aria-label="放大图谱" disabled={camera.scale >= camera.maxScale} onClick={() => camera.zoomBy(1.25)}><Plus size={18} aria-hidden /></Button>
      <Button className={styles.fit} onClick={() => camera.fit()}><Maximize size={16} aria-hidden />适应画布</Button>
      <Button className={styles.touchControl} aria-pressed={touchPan} onClick={() => setTouchPan(current => !current)}>
        触屏手势
      </Button>
    </div>
    <div className={styles.stage} ref={viewport} role="region" aria-label="技能图谱画布" aria-describedby="skill-map-controls"
      style={compact ? { height: bounds.bottom - bounds.top + 36 } : undefined}
      tabIndex={0} data-touch-pan={touchPan || undefined} data-overview={!direction || undefined}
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
        <SkillConnections layout={layout} size={size} direction={direction} topic={topic} />
        <span className={styles.root} style={boxStyle(layout.root)}>{siteMetadata.name}</span>
        {layout.branches.map(branch => <button type="button" className={styles.branch} key={branch.id}
          style={boxStyle(branch)} data-direction={branch.id} aria-expanded={branch.topics.length > 0}
          aria-pressed={direction?.id === branch.id}
          onClick={() => select(direction?.id === branch.id ? undefined : branch.id)}>
          {branch.label}
        </button>)}
        {layout.branches.flatMap(branch => branch.topics.map((item, index) => {
          const destination = getSkillDestination(item)
          const style = {
            ...boxStyle(item),
            '--open-x': `${(branch.x - item.x) * .18}px`,
            '--open-y': `${(branch.y - item.y) * .18}px`,
            animationDelay: `${Math.min(index, 6) * 24}ms`,
          }
          return <button type="button" className={styles.topic} key={item.id} data-direction={branch.id}
            style={style}
            aria-pressed={item.id === topic?.id} onClick={() => select(item.id)}>
            {item.label}{destination && <BookOpen className={styles.topicMark} size={14} aria-hidden />}
          </button>
        }))}
      </div>
    </div>
    <p id="skill-map-controls" className={styles.canvasHint}>
      <span className={styles.mouseHint}>拖动平移 · Ctrl / ⌘ + 滚轮缩放</span>
      <span className={styles.touchHint}>{touchPan ? '单指拖动 · 双指缩放' : '开启触屏手势可拖动和双指缩放'}</span>
      <span className="sr-only">画布获得焦点后，可用方向键平移。</span>
    </p>
  </div>
}
