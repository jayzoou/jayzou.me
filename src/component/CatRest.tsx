import type { ReactNode } from 'react'
import type { RestPose } from '../../shared/activity'
import { lookAt } from '../lib/catMotion'
import CatFace from './CatFace'
import { Hoodie } from './CatOutfit'
import { Laptop } from './DeskScenes'
import s from './CatRest.module.css'

function Paw({ x, y }: { x: number; y: number }) {
  return <g transform={`translate(${x} ${y})`}>
    <ellipse rx="7.2" ry="4.3" fill="#ffd5a0" stroke="#c97a30" strokeWidth=".7" />
    <path d="M1 4V2m3 1V1" stroke="#da985d" strokeWidth=".85" />
  </g>
}

type Outfit = { outfit: ReactNode; casual?: boolean }

function Stretch({ outfit, casual }: Outfit) {
  return <>
    <g className={s.highTail}>
      <path d="M29 36C5 35 9 4 22 11" stroke="#f5a623" strokeWidth="8" />
      <path d="M11 23l5-2m-2 9 4-3" stroke="#ca7e30" strokeWidth="2.5" />
    </g>
    <path d="M30 39 37 58" stroke="#da8b32" strokeWidth="8" />
    <Paw x={39} y={59} />
    <g className={s.arch}>
      <path d="M20 61Q13 24 32 23C48 21 44 44 71 46L69 61Q45 59 36 49L31 62Z" fill="#f5a623" />
      {casual ? <g data-hoodie="">
        <path d="M19 46Q17 26 31 23Q40 21 48 36L41 53L34 49Z" fill="#58bba9" />
        <path d="M22 32q10 0 16-6M21 38q12-1 20-7" stroke="#d5f6d9" strokeWidth="2.5" />
      </g> : <path d="M30 25q1 5-2 9m10-8q1 4-2 7" stroke="#cf7a24" strokeWidth="3" />}
    </g>
    <Paw x={27} y={61} />
    <g className={s.reach}>
      <path d="M57 52Q80 55 97 57m-51-3q13 8 34 7" stroke="#f5a623" strokeWidth="8" />
      <Paw x={98} y={58} />
      <Paw x={82} y={61} />
    </g>
    <g className={s.bow}>
      <g transform="translate(36 7) rotate(9 32 36) scale(.95)">
        <CatFace blink />
        {outfit}
        <path d="M17 37h4m22 0h4" stroke="#ffa277" strokeWidth="2.6" />
      </g>
    </g>
    <path className={s.rays} d="M99 23l4-6m0 12 7-1M45 9V3m-6 10-5-4" stroke="#ffbd6e" strokeWidth="2" />
  </>
}

function Nap({ outfit }: Outfit) {
  return <>
    <path d="M17 63Q11 62 14 56T27 54H92Q108 53 104 62Q104 65 94 65H23Z" fill="#418c8b" />
    <path d="M17 60q40 4 83 0" stroke="#9ed6c2" strokeWidth="2" strokeDasharray="3 3" />
    <g className={s.breathe}>
      <path d="M39 54C46 27 57 24 73 24Q98 25 99 48Q99 60 83 59H45Z" fill="#f5a623" />
      <path d="M55 32Q75 26 94 35Q80 39 79 55L50 59Z" fill="#62aaa4" />
      <path d="M62 32q9 8 5 21m10-21 1 14" stroke="#9ad6bf" strokeWidth="2" />
      <path d="M60 38q11-1 24 4m-23 3q10 1 17 4" stroke="#397d7c" strokeWidth="1.4" />
    </g>
    <g className={s.curl}>
      <path d="M94 42Q102 60 64 55" stroke="#ffc156" strokeWidth="10" />
      <path d="M76 52l-1 6m10-7 1 6m6-9 4 4" stroke="#d98930" strokeWidth="2.7" />
    </g>
    <g className={s.nod}>
      <g transform="translate(10 7) rotate(-8 32 36) scale(.93)">
        <CatFace sleeping />
        {outfit}
        <path d="M17 38h4m22 0h4" stroke="#ffa277" strokeWidth="2.4" />
      </g>
    </g>
    <Paw x={31} y={58} /><Paw x={48} y={58} />
    <g stroke="#92c5df" strokeWidth="2">
      <path className={s.smallZ} d="M65 18h5l-5 5h5" />
      <path className={s.largeZ} d="M77 7h8l-8 9h8" />
    </g>
  </>
}

function Yarn({ outfit, casual }: Outfit) {
  return <>
    <path className={s.tail} d="M33 58C7 71 6 33 13 40" stroke="#f5a623" strokeWidth="7" />
    <path d="M20 64Q24 36 42 40Q62 44 61 64Z" fill="#f5a623" />
    {casual && <Hoodie />}
    <g className={s.watch}>
      <g transform="translate(6 0)"><CatFace pose={lookAt(87, 62)} />{outfit}</g>
    </g>
    <Paw x={31} y={60} />
    <g className={s.bat}>
      <path d="M44 54Q51 56 60 54" stroke="#f5a623" strokeWidth="9" />
      <Paw x={61} y={54} />
    </g>
    <path d="M53 64Q59 59 64 63T74 62Q83 53 93 62T108 61" stroke="#e46d78" strokeWidth="1.6" />
    <g className={s.ball}>
      <circle cx="80" cy="52" r="12.5" fill="#ef7686" stroke="#b94b66" />
      <path d="M69 47q13-3 20 12M68 51q11-3 18 11m-17-7q8-2 13 8M78 40q10 2 14 12" stroke="#b94b66" strokeWidth="1.5" />
      <path d="M72 44q13 0 18 12M70 58q4-13 16-16M72 61q5-13 17-16M77 63q4-10 14-14" stroke="#ffb6aa" strokeWidth="1.6" />
    </g>
    <path className={s.bounce} d="M95 38l4-4m1 9 5-1" stroke="#ffbe76" strokeWidth="1.8" />
  </>
}

function Wake({ outfit, casual }: Outfit) {
  return <>
    <path d="M29 59C9 68 5 43 14 48" stroke="#f5a623" strokeWidth="7" />
    <path d="M21 64Q22 40 40 40Q58 40 61 64Z" fill="#f5a623" />
    {casual && <Hoodie />}
    <g className={s.lift}>
      <g transform="translate(9 0)">
        <CatFace sleeping pose={lookAt(68, 58)} />
        {outfit}
      </g>
    </g>
    <path d="M31 63h56" stroke="#9a9b98" strokeWidth="4" />
    <Paw x={35} y={60} />
    <g className={s.rub}>
      <path d="M47 57 50 36" stroke="#f5a623" strokeWidth="9" />
      <Paw x={51} y={34} />
    </g>
    <g className={s.lid}><Laptop working /></g>
  </>
}

export default function CatRest({ pose, ...clothes }: Outfit & { pose: RestPose | 'wake' }) {
  if (pose === 'stretch') return <Stretch {...clothes} />
  if (pose === 'nap') return <Nap {...clothes} />
  if (pose === 'yarn') return <Yarn {...clothes} />
  return <Wake {...clothes} />
}
