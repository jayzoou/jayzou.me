import { lookAt } from '../lib/catMotion'
import CatFace from './CatFace'
import s from './DeskCat.module.css'

export default function DeskCat({ open = false, working }: { open?: boolean; working: boolean }) {
  return <svg className={s.cat} data-working={working || undefined} data-open={open || undefined} viewBox="0 0 116 74" aria-hidden="true" fill="none" strokeLinejoin="round" strokeLinecap="round">
    <path d="M6 66H111" stroke="#997654" strokeWidth="3" />
    <g className={s.tail}>
      <path d="M30 59C8 69 6 43 14 48" stroke="#f5a623" strokeWidth="7" />
      <path d="M13 58l5-3m-1 7 3-5" stroke="#c97a30" strokeWidth="2" />
    </g>
    <path d="M21 64Q22 40 40 40Q58 40 61 64Z" fill="#f5a623" />
    <path d="M31 64Q31 48 42 48Q52 48 54 64" fill="#ffe0b2" />
    <g className={s.head}>
      <g transform="translate(9 0)">
        <CatFace hovered={open && !working} pose={working ? lookAt(68, 58) : lookAt(81, 49)} />
      </g>
    </g>
    <path d="M31 63h56" stroke="#9a9b98" strokeWidth="4" />
    <g fill="#ffd5a0" stroke="#c97a30" strokeWidth=".6">
      <ellipse className={s.left} cx="35" cy="60" rx="6.3" ry="3.8" />
      <ellipse className={s.right} cx="49" cy="60" rx="6.3" ry="3.8" />
    </g>
    <path d="M53 62l5-23q.5-2 3-2h31q2 0 1.5 2L90 62Z" fill="#585b5d" stroke="#969794" strokeWidth="1.3" />
    <path d="M71 47l-4 3 3 3m8-6 3 3-4 3m-2-7-3 8" stroke={working ? "var(--color-success)" : "#ffe0b2"} strokeWidth="1.6" />
    <path d="M107 55q8 0 0 6" stroke="#c48f64" strokeWidth="2" />
    <path d="M97 53h11v9q-5 5-11 0Z" fill="#c48f64" />
    <path className={s.steam} d="M101 49c-5-4 4-5 0-10m4 10c-3-3 4-4 1-7" stroke="#b3b2ab" strokeWidth="1.4" />
    <path className={s.spark} d="M15 13v8m-4-4h8M75 8v5m-2.5-2.5h5" stroke="#ffbf70" strokeWidth="1.5" />
  </svg>
}
