import { useId, type Ref } from 'react'
import { lookAt, type CatPose } from '../lib/catMotion'

type Parts = Record<'leftPupil' | 'rightPupil' | 'leftShine' | 'rightShine', Ref<SVGCircleElement>> & { face: Ref<SVGGElement> }
const neutral = lookAt(32, 36, { radius: 0, rotation: 0, shift: 0 })

export default function CatFace({ parts, crossfade = true, hovered = false, blink = false, sleeping = false, clipEyes = false, pose = neutral }: {
  parts?: Parts; crossfade?: boolean; hovered?: boolean; blink?: boolean; sleeping?: boolean; clipEyes?: boolean; pose?: CatPose
}) {
  const lids = useId()
  const { left, right, faceShift } = pose
  const eyeTransition = crossfade ? 'opacity 0.2s ease' : undefined
  const earTransition = crossfade ? 'opacity 0.3s ease' : undefined
  return (
    <>
      <g data-ear="left" data-joint="" style={{ opacity: hovered ? 0 : 1, transition: earTransition }}>
        <path d="M 13,28 Q 6,20 10,9 Q 13,4 19,9 Q 24,16 26,23 Z" fill="#f5a623" />
        <path d="M 15,25 Q 10,18 13,11 Q 15,7 19,11 Q 22,16 24,22 Z" fill="#ffd5a0" />
      </g>
      <g style={{ opacity: hovered ? 1 : 0, transition: earTransition }}>
        <path d="M 13,28 Q 10,21 12,16 L 19,13 Q 24,16 26,23 Z" fill="#f5a623" />
        <polygon points="12,16 19,13 17,24" fill="#d4801a" />
        <line x1="12" y1="16" x2="19" y2="13" stroke="#c07015" strokeWidth="0.8" strokeLinecap="round" />
      </g>

      <g data-ear="right" data-joint="" style={{ opacity: hovered ? 0 : 1, transition: earTransition }}>
        <path d="M 51,28 Q 58,20 54,9 Q 51,4 45,9 Q 40,16 38,23 Z" fill="#f5a623" />
        <path d="M 49,25 Q 54,18 51,11 Q 49,7 45,11 Q 42,16 40,22 Z" fill="#ffd5a0" />
      </g>
      <g style={{ opacity: hovered ? 1 : 0, transition: earTransition }}>
        <path d="M 51,28 Q 54,21 52,16 L 45,13 Q 40,16 38,23 Z" fill="#f5a623" />
        <polygon points="52,16 45,13 47,24" fill="#d4801a" />
        <line x1="52" y1="16" x2="45" y2="13" stroke="#c07015" strokeWidth="0.8" strokeLinecap="round" />
      </g>

      <ellipse cx="32" cy="36" rx="25" ry="22" fill="#f5a623" />
      <ellipse cx="32" cy="38" rx="18" ry="15" fill="#ffe0b2" />

      {clipEyes && <defs>
        <clipPath id={lids} data-lids="">
          <ellipse cx="22" cy="32" rx="5.5" ry="6" />
          <ellipse cx="42" cy="32" rx="5.5" ry="6" />
        </clipPath>
      </defs>}
      <g data-awake="" clipPath={clipEyes ? `url(#${lids})` : undefined} opacity={hovered || blink || sleeping ? 0 : 1} style={{ transition: eyeTransition }}>
        <ellipse cx="22" cy="32" rx="5.5" ry="6" fill="white" />
        <ellipse cx="42" cy="32" rx="5.5" ry="6" fill="white" />
        <g data-gaze="">
          <circle ref={parts?.leftPupil} cx={left.x} cy={left.y} r="3" fill="#1a1a2e" />
          <circle ref={parts?.rightPupil} cx={right.x} cy={right.y} r="3" fill="#1a1a2e" />
          <circle ref={parts?.leftShine} cx={left.x + 1.5} cy={left.y - 1.5} r="1.2" fill="white" opacity="0.9" />
          <circle ref={parts?.rightShine} cx={right.x + 1.5} cy={right.y - 1.5} r="1.2" fill="white" opacity="0.9" />
        </g>
      </g>
      <g data-closed="" transform={sleeping ? 'translate(0 66) scale(1 -1)' : undefined}
        style={{ opacity: hovered || blink || sleeping ? 1 : 0, transition: eyeTransition }}>
        <path d="M17 33 Q22 27 27 33" stroke="#1a1a2e" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <path d="M37 33 Q42 27 47 33" stroke="#1a1a2e" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      </g>

      <g ref={parts?.face} transform={`translate(${faceShift.x} ${faceShift.y})`}>
        <ellipse cx="32" cy="40" rx="2" ry="1.5" fill="#ff8a80" />
        <path data-awake="" d="M28 42 Q32 46 36 42" stroke="#c97a30" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        <path d="M32 40 L32 42" stroke="#c97a30" strokeWidth="1" strokeLinecap="round" />
        <path data-whiskers="" d="M14 37L4 35M14 40L4 41" stroke="#c97a30" strokeWidth=".8" strokeLinecap="round" />
        <line x1="50" y1="37" x2="60" y2="35" stroke="#c97a30" strokeWidth="0.8" strokeLinecap="round" />
        <line x1="50" y1="40" x2="60" y2="41" stroke="#c97a30" strokeWidth="0.8" strokeLinecap="round" />
      </g>
    </>
  )
}
