import { useEffect, useRef, useState } from 'react'
import { lookAt } from '../lib/catMotion'
import { useExploreTarget } from '../lib/explore/targets'
import CatFace from './CatFace'

type InteractiveCatProps = {
  size?: number
  className?: string
}

const InteractiveCat = ({ size = 28, className = '' }: InteractiveCatProps) => {
  const svgRef = useRef<SVGSVGElement>(null)
  const { publish, active } = useExploreTarget('interactive-cat', '页头小猫', svgRef)
  const leftPupil = useRef<SVGCircleElement>(null)
  const rightPupil = useRef<SVGCircleElement>(null)
  const leftShine = useRef<SVGCircleElement>(null)
  const rightShine = useRef<SVGCircleElement>(null)
  const face = useRef<SVGGElement>(null)
  const [hovered, setHovered] = useState(false)

  // Pointer tracking writes SVG attributes directly; React state would re-render the header at 60fps.
  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return undefined

    let raf = 0
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

    const onMove = (event: MouseEvent) => {
      if (reducedMotion.matches) return
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const rect = svg.getBoundingClientRect()
        if (!rect.width) return

        const scale = 64 / rect.width
        const x = (event.clientX - rect.left) * scale
        const y = (event.clientY - rect.top) * scale
        const result = lookAt(x, y)
        if (active()) publish(() => ({
          '指针 · SVG 坐标': `${Math.round(x)}, ${Math.round(y)}`,
          '左瞳孔中心': `${result.left.x.toFixed(1)}, ${result.left.y.toFixed(1)}`,
          '右瞳孔中心': `${result.right.x.toFixed(1)}, ${result.right.y.toFixed(1)}`,
          '转头角度': `${result.rotDeg.toFixed(2)}°`,
        }))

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
      })
    }

    window.addEventListener('mousemove', onMove)
    const resetTransform = () => {
      if (!reducedMotion.matches) {
        publish(() => ({ '跟随': '移动鼠标开始观察' }))
        return
      }
      cancelAnimationFrame(raf)
      svg.style.transform = ''
      publish(() => ({ '跟随': '已减少动态效果' }))
    }
    resetTransform()
    reducedMotion.addEventListener('change', resetTransform)

    return () => {
      window.removeEventListener('mousemove', onMove)
      reducedMotion.removeEventListener('change', resetTransform)
      cancelAnimationFrame(raf)
      svg.style.transform = ''
    }
  }, [active, publish])

  return (
    <svg
      ref={svgRef}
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
      <CatFace hovered={hovered} parts={{ leftPupil, rightPupil, leftShine, rightShine, face }} />
    </svg>
  )
}

export default InteractiveCat
