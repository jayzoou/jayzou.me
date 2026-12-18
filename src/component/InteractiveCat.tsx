import { useEffect, useRef, useState } from 'react'
import { lookAt, type CatPose } from '../lib/catMotion'
import type { GuideActivity } from '../lib/ai/guideActivity'
import { useExploreTarget } from '../lib/explore/targets'
import CatFace from './CatFace'

const poses = {
  focused: lookAt(59, 107),
  typing: lookAt(88, 95),
  thinking: lookAt(12, -18),
  replying: lookAt(45, 86),
}
const neutral = lookAt(32, 36, { radius: 0, rotation: 0, shift: 0 })

type InteractiveCatProps = {
  activity: GuideActivity
  size?: number
  className?: string
}

const InteractiveCat = ({ activity, size = 28, className = '' }: InteractiveCatProps) => {
  const svgRef = useRef<SVGSVGElement>(null)
  const { publish, active } = useExploreTarget('interactive-cat', '页头小猫', svgRef)
  const leftPupil = useRef<SVGCircleElement>(null)
  const rightPupil = useRef<SVGCircleElement>(null)
  const leftShine = useRef<SVGCircleElement>(null)
  const rightShine = useRef<SVGCircleElement>(null)
  const face = useRef<SVGGElement>(null)
  const [hovered, setHovered] = useState(false)
  const [reduced, setReduced] = useState(false)
  const pointer = useRef<CatPose | null>(null)

  // Pointer tracking writes SVG attributes directly; React state would re-render the header at 60fps.
  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return undefined

    let raf = 0
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

    const draw = (result: CatPose) => {
      svg.style.transform = `rotate(${result.rotDeg.toFixed(2)}deg)`
      leftPupil.current?.setAttribute('cx', result.left.x.toFixed(2))
      leftPupil.current?.setAttribute('cy', result.left.y.toFixed(2))
      rightPupil.current?.setAttribute('cx', result.right.x.toFixed(2))
      rightPupil.current?.setAttribute('cy', result.right.y.toFixed(2))
      leftShine.current?.setAttribute('cx', (result.left.x + 1.5).toFixed(2))
      leftShine.current?.setAttribute('cy', (result.left.y - 1.5).toFixed(2))
      rightShine.current?.setAttribute('cx', (result.right.x + 1.5).toFixed(2))
      rightShine.current?.setAttribute('cy', (result.right.y - 1.5).toFixed(2))
      face.current?.setAttribute('transform', `translate(${result.faceShift.x.toFixed(2)} ${result.faceShift.y.toFixed(2)})`)
    }

    let clientX = 0
    let clientY = 0
    const onMove = (event: MouseEvent) => {
      clientX = event.clientX
      clientY = event.clientY
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        const rect = svg.getBoundingClientRect()
        if (!rect.width) return

        const scale = 64 / rect.width
        const x = (clientX - rect.left) * scale
        const y = (clientY - rect.top) * scale
        const result = lookAt(x, y)
        pointer.current = result
        draw(result)
        if (active()) publish(() => ({
          '指针 · SVG 坐标': `${Math.round(x)}, ${Math.round(y)}`,
          '左瞳孔中心': `${result.left.x.toFixed(1)}, ${result.left.y.toFixed(1)}`,
          '右瞳孔中心': `${result.right.x.toFixed(1)}, ${result.right.y.toFixed(1)}`,
          '转头角度': `${result.rotDeg.toFixed(2)}°`,
        }))
      })
    }

    let visible = true
    const track = () => {
      cancelAnimationFrame(raf)
      raf = 0
      window.removeEventListener('mousemove', onMove)
      if (visible && !reducedMotion.matches && (activity === 'idle' || activity === 'typing' || activity === 'focused')) {
        window.addEventListener('mousemove', onMove)
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting === visible) return
      visible = entry.isIntersecting
      track()
    })
    observer.observe(svg)
    const resetTransform = () => {
      track()
      setReduced(reducedMotion.matches)
      if (reducedMotion.matches) {
        pointer.current = null
        draw(neutral)
        svg.style.transform = ''
        publish(() => ({ '跟随': '已减少动态效果' }))
        return
      }
      draw(activity === 'idle' || activity === 'complete' ? pointer.current ?? neutral : poses[activity])
      publish(() => ({ '跟随': '移动鼠标开始观察' }))
    }
    resetTransform()
    reducedMotion.addEventListener('change', resetTransform)

    return () => {
      observer.disconnect()
      window.removeEventListener('mousemove', onMove)
      reducedMotion.removeEventListener('change', resetTransform)
      cancelAnimationFrame(raf)
      svg.style.transform = ''
    }
  }, [active, publish, activity])

  return (
    <svg
      ref={svgRef}
      data-activity={reduced ? 'idle' : activity}
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      style={{
        display: 'block',
        overflow: 'visible',
        transition: 'transform 0.5s cubic-bezier(0.25, 1.4, 0.5, 1)',
        transformOrigin: 'center',
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <CatFace hovered={hovered} blink={!reduced && activity === 'complete'} parts={{ leftPupil, rightPupil, leftShine, rightShine, face }} />
    </svg>
  )
}

export default InteractiveCat
