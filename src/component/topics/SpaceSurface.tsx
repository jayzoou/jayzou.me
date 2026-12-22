import { useEffect, useRef, useState, type RefObject } from 'react'
import { visibleAxes, weight, type FilterId, type ArticlePoint, type Selection } from '../../lib/articleTopics'
import { topicMap } from '../../content/catalog'
import s from './TopicSpace.module.css'

type Point = { x: number; y: number }
interface Props {
  selection: Selection
  hits: ArticlePoint[]
  sky: RefObject<HTMLDivElement | null>
  paused: boolean
  pointer: RefObject<Point | null>
}

// Project a regular grid onto two ridges. Both canvases sample the same surface.
const hill = (x: number, y: number) => Math.exp(-(x * x + y * y))
function surface(u: number, v: number, w: number, h: number) {
  const x = .5 + u * (1.04 + .36 * v) + .145 * v
  const z = .305 * hill((x - .23 - .06 * v) / .185, (v - .1) / .34)
    + .352 * hill((x - .75 + .12 * v) / .21, (v + .02) / .31)
    - .125 * hill((x - .48) / .135, (v - .12) / .33)
    + .032 * Math.sin(17 * x + 4 * v) * Math.cos(6 * v)
  return { x: w * x, y: h * (.5 + .78 * (.156 + .83 * v - .135 * x - z)) }
}

function terrain(ctx: CanvasRenderingContext2D, w: number, h: number) {
  let seed = 2751
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const ink = ctx.createLinearGradient(0, 0, w, 0)
  ink.addColorStop(0, '#bd7741')
  ink.addColorStop(.26, '#ffb660')
  ink.addColorStop(.47, '#ffe2ad')
  ink.addColorStop(.64, '#9fddd1')
  ink.addColorStop(.82, '#71dfdc')
  ink.addColorStop(1, '#438384')
  ctx.fillStyle = ctx.strokeStyle = ink
  ctx.lineWidth = .65
  const columns = Math.ceil(w / (w < 600 ? 4.4 : 5.4))
  const rows = w < 600 ? 64 : 92
  for (let r = 0; r <= rows; r++) {
    const v = r / rows - .5
    const fade = Math.cos(Math.PI * v) ** 1.6
    ctx.beginPath()
    for (let k = 0; k <= columns; k++) {
      const { x, y } = surface(k / columns - .5, v, w, h)
      ctx.lineTo(x, y)
      ctx.globalAlpha = fade * (.2 + .43 * random())
      const size = .86 + random() ** 6 * 1.15
      ctx.fillRect(x, y, size, size)
      if (random() > .89) {
        ctx.globalAlpha *= .55
        ctx.fillRect(x + (random() - .5) * 9, y - random() ** 3 * 38, size, size)
      }
    }
    if (r % 4 === 0) {
      ctx.globalAlpha = fade * .26
      ctx.stroke()
    }
  }
  for (let k = 0; k <= columns; k += 5) {
    ctx.beginPath()
    for (let r = 0; r <= 60; r++) {
      const p = surface(k / columns - .5, (r / 60 - .5) * .83, w, h)
      ctx.lineTo(p.x, p.y)
    }
    ctx.globalAlpha = .076
    ctx.stroke()
  }
  for (let j = 0; j < w * 1.45; j++) {
    ctx.globalAlpha = random() ** 2 * .55
    ctx.beginPath()
    ctx.arc(w * random(), h * random(), .28 + random() ** 5 * .83, 0, 2 * Math.PI)
    ctx.fill()
  }
}

function sparks(ctx: CanvasRenderingContext2D, w: number, h: number, time: number, cursor: Point | null) {
  ctx.clearRect(0, 0, w, h)
  ctx.lineCap = 'round'
  const x = w / 2 + (cursor?.x ?? 0)
  const y = h / 2 + (cursor?.y ?? 0)
  if (cursor) {
    const halo = ctx.createRadialGradient(x, y, 0, x, y, 110)
    halo.addColorStop(0, '#ffe2a41f')
    halo.addColorStop(1, 'transparent')
    ctx.globalAlpha = 1
    ctx.fillStyle = halo
    ctx.fillRect(x - 110, y - 110, 220, 220)
  }
  for (let i = 0; i < (w < 640 ? 100 : 240); i++) {
    const phase = (time * (.022 + i % 7 * .004) + i * .618) % 1
    const v = .29 * Math.sin(i * 13) + .035 * Math.sin(time + i)
    const bright = i % 8 === 1
    const head = surface(phase - .5, v, w, h)
    const tail = surface(phase - .5 - (bright ? .01 : .002), v, w, h)
    const dx = x - head.x
    const dy = y - head.y
    const pull = cursor ? Math.max(0, 1 - (dx * dx + dy * dy) / 23000) ** 2 : 0
    const bx = (dx * .42 - dy * .44) * pull
    const by = (dy * .42 + dx * .44) * pull
    ctx.strokeStyle = head.x < w / 2 ? '#ffbc74' : '#84e0dc'
    ctx.lineWidth = bright ? 1.35 : .95
    ctx.globalAlpha = Math.sin(Math.PI * phase) * (bright ? .94 : .56 + .44 * pull)
    ctx.beginPath()
    ctx.moveTo(tail.x + .82 * bx, tail.y + .82 * by)
    ctx.lineTo(head.x + bx, head.y + by)
    ctx.stroke()
    if (bright) {
      ctx.lineWidth = 5
      ctx.globalAlpha *= .13
      ctx.stroke()
      ctx.globalAlpha = Math.sin(Math.PI * phase)
      ctx.fillStyle = '#ffebc4'
      ctx.beginPath()
      ctx.arc(head.x + bx, head.y + by, 1.35, 0, 2 * Math.PI)
      ctx.fill()
    }
  }
}

// Measure the real button markers so the paths still meet them on narrow screens.
function Connections({ selection, hits }: Pick<Props, 'selection' | 'hits'>) {
  const axes = visibleAxes(selection)
  const axisKey = axes.flat().join(',')
  const svg = useRef<SVGSVGElement>(null)
  const [anchors, setAnchors] = useState<Record<string, Point & { width: number }>>({})
  useEffect(() => {
    const sky = svg.current?.parentElement
    if (!sky) return
    const nodes = sky.querySelectorAll<HTMLElement>('[data-topic] i, input[data-axis]')
    const observer = new ResizeObserver(() => {
      const field = sky.getBoundingClientRect()
      const positions: typeof anchors = {}
      for (const node of nodes) {
        const { left, top, width, height } = node.getBoundingClientRect()
        const button = node.closest('button')
        const key = button?.dataset.topic ?? node.dataset.axis
        if (key) positions[key] = { x: left - field.left + width / 2, y: top - field.top + height / 2, width }
      }
      setAnchors(positions)
    })
    observer.observe(sky)
    nodes.forEach(node => observer.observe(node))
    return () => observer.disconnect()
  }, [axisKey])

  const nodes: FilterId[] = [...topicMap.north, ...axes.flat(), ...topicMap.south]
  const targets = nodes.filter(id => hits.some(hit => weight(hit, id)))
  const origins: readonly string[] = selection.kind === 'near' ? [selection.point.primary] : selection.kind === 'mix'
    ? [String(axes.findIndex(pair => pair[0] === selection.ids[0]))] : selection.ids
  // An off-map filter connects its matching topics to each other.
  const sources: readonly string[] = origins.some(id => anchors[id]) ? origins : targets.slice(0, 1)
  return <svg aria-hidden className={s.paths} ref={svg}>
    {sources.map(id => {
      const source = anchors[id]
      if (!source) return null
      const { y, width } = source
      // The range thumb travels within the track, inset by its own radius.
      const x = source.x + (selection.kind === 'mix' ? (selection.percent / 100 - .5) * (width - 14) : 0)
      return targets.map(target => {
        const end = anchors[target]
        if (!end || id === target || (sources.includes(target) && id > target)) return null
        const lift = Math.min(58, Math.abs(end.x - x) * .24 + 10)
        const path = 'M' + x + ' ' + y + ' Q' + (x + end.x) / 2 + ' ' + ((y + end.y) / 2 - lift) + ' ' + end.x + ' ' + end.y
        return <g key={id + target}>
          <path d={path} /><path className={s.glint} d={path} pathLength={1} />
        </g>
      })
    })}
  </svg>
}

export default function SpaceSurface({ selection, hits, paused, pointer, sky }: Props) {
  const background = useRef<HTMLCanvasElement>(null)
  const lights = useRef<HTMLCanvasElement>(null)
  const elapsed = useRef(0)
  useEffect(() => {
    const base = background.current
    const layer = lights.current
    const still = base?.getContext('2d')
    const motion = layer?.getContext('2d')
    if (!base || !layer || !still || !motion) return
    const resize = new ResizeObserver(() => {
      const width = base.clientWidth
      const height = base.clientHeight
      const scale = Math.min(2, window.devicePixelRatio, 3200 / width)
      for (const ctx of [still, motion]) {
        ctx.canvas.width = Math.round(width * scale)
        ctx.canvas.height = Math.round(height * scale)
        ctx.setTransform(scale, 0, 0, scale, 0, 0)
      }
      terrain(still, width, height)
      sparks(motion, width, height, elapsed.current, null)
    })
    resize.observe(base)
    return () => resize.disconnect()
  }, [])

  useEffect(() => {
    const layer = lights.current
    const motion = layer?.getContext('2d')
    if (!layer || !motion) return
    const preference = matchMedia('(prefers-reduced-motion: reduce)')
    let visible = false
    let frame = 0
    let previous = 0
    const animate = (now: number) => {
      if (now - previous >= 1000 / 30 - 1) {
        elapsed.current += Math.min(64, now - previous) / 1000
        sparks(motion, layer.clientWidth, layer.clientHeight, elapsed.current, pointer.current)
        previous = now
      }
      frame = requestAnimationFrame(animate)
    }
    function update() {
      cancelAnimationFrame(frame)
      if (!paused && !preference.matches && visible && !document.hidden) {
        frame = requestAnimationFrame(animate)
      } else if (motion && layer) {
        sparks(motion, layer.clientWidth, layer.clientHeight, elapsed.current, null)
      }
    }
    const viewport = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.5
      update()
    }, { threshold: 0.5 })
    // Measure the interactive sky, excluding the canvas bleed behind the results.
    if (sky.current) viewport.observe(sky.current)
    preference.addEventListener('change', update)
    document.addEventListener('visibilitychange', update)
    return () => {
      cancelAnimationFrame(frame)
      viewport.disconnect()
      preference.removeEventListener('change', update)
      document.removeEventListener('visibilitychange', update)
    }
  }, [paused, pointer, sky])

  return <>
    <div className={s.surface} aria-hidden>
      <canvas ref={background} />
      <canvas ref={lights} />
    </div>
    <Connections selection={selection} hits={hits} />
  </>
}
