import { useId, useLayoutEffect, useRef, type RefObject } from 'react'
import { alignContact } from '../lib/catMotion'
import s from './CatPlay.module.css'

type ContactProps = { anchor: RefObject<SVGGElement | null>; paused: boolean }

// Only follow a live, visible gesture. Slow motion seeks the same anchors
// explicitly, and reduced motion has no flight or hand animation to sample.
function useContact({ anchor, paused }: ContactProps) {
  const ref = useRef<SVGGElement>(null)
  useLayoutEffect(() => {
    const overlay = ref.current
    const target = anchor.current
    const track = overlay?.getAnimations()[0]
    if (paused || !overlay || !target || !track) return
    let frame: number
    const follow = () => {
      alignContact(overlay, target)
      if (track.playState === 'running') frame = requestAnimationFrame(follow)
    }
    follow()
    return () => cancelAnimationFrame(frame)
  }, [anchor, paused])
  return ref
}

export function Treat(props: ContactProps) {
  const fish = useContact(props)
  const edge = useId()
  // The local origin is the nose of the fish. Once it touches the muzzle
  // the body slides past this edge, leaving the tail visible until last.
  return <g ref={fish} className={s.fish} data-fish="" stroke="#a95e32" strokeWidth="1.1">
    <defs><clipPath id={edge}><rect x="-.6" y="-7" width="28" height="14" /></clipPath></defs>
    <g clipPath={`url(#${edge})`}>
      <g className={s.snack} data-snack="">
        <path d="M0 0Q8-10 20-1L26-5 25 0 26 5 20 1Q7 10 0 0Z" fill="#ffbb71" />
        <path d="M9-3.6q3 3.6 0 7.2m5-5 2 3" />
        <circle cx="5" cy="-1" r="1.2" fill="#523622" stroke="none" />
      </g>
    </g>
  </g>
}

export function PetHand({ spot, right, ...props }: ContactProps & {
  spot: 'crown' | 'ear' | 'cheek'; right: boolean
}) {
  const hand = useContact(props)
  // Approach the ear from the side so the cuff clears the home reply bubble.
  const placement = spot === 'crown' ? 'translate(25 16) rotate(-2)'
    : spot === 'ear' ? 'translate(52 21) rotate(2)' : 'translate(54 43) rotate(12)'
  return <g ref={hand} className={s.hand} data-hand={spot}>
    <g transform={spot !== 'crown' && !right ? 'translate(64 0) scale(-1 1)' : undefined}>
      <g transform={placement}>
        <g className={s.palm} data-palm="" strokeWidth=".9" stroke="#ab6951">
          <path d="M17-7Q13-10 9-9L3-8Q.2-7.6 1-5.4Q-1-4.8.3-2.6Q-1.2-.2 1.6.5L8 1.4 6 3Q4.8 5.5 8 5.3L14 3.5Q16 3 18 1L21 1V-7Z" fill="#ffdbb3" />
          <path d="M1-5.4 7-6M.3-2.6 6-3M8 1.4l3-.8" stroke="#db9573" />
          <path d="M11 3.8 15 1.8 18-.8H21V1H18Q16 3 11 3.8" fill="#efac87" stroke="none" />
          <rect x="18" y="-8.5" width="7" height="11.5" rx="2" fill="#80b8c6" stroke="#385866" />
          <path d="M20.5-6.5v7" stroke="#c6ebed" strokeWidth="1.4" />
        </g>
      </g>
    </g>
  </g>
}
