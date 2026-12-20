import type { Ref } from 'react'
import type { ProjectActivity } from '../../shared/activity'
import { lookAt } from '../lib/catMotion'
import type { CatMood } from '../lib/useCatInteraction'
import type { CatAction } from '../../shared/deskCat'
import CatFace from './CatFace'
import { Book, Garden, Headphones, Launch, PaperPlane, RecordPlayer } from './DeskScenes'
import s from './DeskCat.module.css'

export type DeskActivity = 'article' | ProjectActivity['kind']

const scenes = {
  article: 'reading', created: 'gardening', push: 'sending', updated: 'sending', release: 'launch',
} as const satisfies Record<DeskActivity, string>

interface DeskCatProps {
  activity?: DeskActivity
  ref?: Ref<SVGSVGElement>
  attention?: CatAction
  open?: boolean
  working: boolean
  listening?: boolean
  mood?: CatMood
  hint?: CatAction
}

export default function DeskCat({ ref, attention, open = false, working, listening, activity, mood, hint }: DeskCatProps) {
  const scene = working ? 'coding' : listening ? 'listening' : activity && scenes[activity]
  const laptop = !scene || scene === 'coding' || scene === 'sending'
  const feeding = mood === 'feed' || mood === 'chewing'
  const pose = attention ? lookAt(attention === 'pet' ? 0 : 96, 110)
    : feeding ? lookAt(80, 78)
    : scene === 'reading' ? lookAt(51, 58) : scene === 'sending' || scene === 'launch' ? lookAt(88, 24)
    : working ? lookAt(68, 58) : lookAt(81, 49)
  return <svg ref={ref} className={s.cat} data-scene={scene} data-attention={attention} data-working={working && !mood || undefined} data-open={open || undefined}
    data-mood={feeding ? 'feed' : mood} data-hint={hint} viewBox="0 0 116 74" aria-hidden="true" fill="none" strokeLinejoin="round" strokeLinecap="round">
    <path d="M6 66H111" stroke="#997654" strokeWidth="3" />
    <g className={s.tail}>
      <path d="M30 59C8 69 6 43 14 48" stroke="#f5a623" strokeWidth="7" />
      <path d="M13 58l5-3m-1 7 3-5" stroke="#c97a30" strokeWidth="2" />
    </g>
    <path d="M21 64Q22 40 40 40Q58 40 61 64Z" fill="#f5a623" />
    <path d="M31 64Q31 48 42 48Q52 48 54 64" fill="#ffe0b2" />
    <g className={s.gesture} key={scene}>
      <g className={s.head}>
        <g transform="translate(9 0)">
          <CatFace hovered={mood ? mood === 'pet' : open && !working && !attention}
            blink={mood === 'chewing' || mood === 'happy' || scene === 'listening' && !attention && !feeding} pose={pose} />
          {listening && <Headphones />}
          {(mood === 'pet' || mood === 'chewing') && <g fill="#f69273" opacity=".75">
            <ellipse cx="19" cy="37" rx="3.4" ry="1.7" /><ellipse cx="45" cy="37" rx="3.4" ry="1.7" />
          </g>}
        </g>
      </g>
    </g>
    <g className={s.props}>
      {laptop && <path d="M31 63h56" stroke="#9a9b98" strokeWidth="4" />}
      {scene === 'reading' && <Book />}
      {scene === 'listening' && <RecordPlayer />}
      {scene === 'gardening' && <Garden />}
      {scene === 'launch' && <Launch />}
      <g fill="#ffd5a0" stroke="#c97a30" strokeWidth=".6">
        <ellipse className={s.left} cx="35" cy="60" rx="6.3" ry="3.8" />
        <ellipse className={s.right} cx="49" cy="60" rx="6.3" ry="3.8" />
      </g>
      {laptop && <>
        <path d="M53 62l5-23q.5-2 3-2h31q2 0 1.5 2L90 62Z" fill="#585b5d" stroke="#969794" strokeWidth="1.3" />
        <path d="M71 47l-4 3 3 3m8-6 3 3-4 3m-2-7-3 8" stroke={working ? "var(--color-success)" : "#ffe0b2"} strokeWidth="1.6" />
      </>}
      {(laptop || scene === 'reading') && <>
        <path d="M107 55q8 0 0 6" stroke="#c48f64" strokeWidth="2" />
        <path d="M97 53h11v9q-5 5-11 0Z" fill="#c48f64" />
        <path className={s.steam} d="M101 49c-5-4 4-5 0-10m4 10c-3-3 4-4 1-7" stroke="#b3b2ab" strokeWidth="1.4" />
      </>}
      {scene === 'sending' && <PaperPlane />}
    </g>
    <path className={s.spark} d="M15 13v8m-4-4h8M75 8v5m-2.5-2.5h5" stroke="#ffbf70" strokeWidth="1.5" />
    {mood === 'pet' && <>
      <g className={s.hand}>
        <path d="M34 11c-3.5 1-4.5-3-1-4l9-3h-6c-3-1-2-4 0-4l11-1c5 0 8 3 10 4l2 5-3 5c-4 0-6 1-10 2l-10 2c-3 .5-4-3-1-4l8-3Z" fill="#ffdbb8" stroke="#ba7b4f" strokeWidth="1.1" />
        <path d="M55 3l9 .3 1 11-11-1Z" fill="#83b4db" stroke="#4e7497" strokeWidth="1.1" />
      </g>
      <path className={s.heart} d="M75 17C65 10 73 5 75 10C79 4 86 10 75 17Z" fill="#ff837b" />
    </>}
    {feeding && <>
      <g className={s.fish} stroke="#a95e32" strokeWidth="1.2">
        <path d="M-13 0Q-5-10 7-1L13-5 12 0 13 5 7 1Q-6 10-13 0Z" fill="#f4af62" />
        <path d="M-3-4Q0 0-3 4 M1-2l2 3" />
        <circle cx="-8" cy="-1" r="1.15" fill="#523622" stroke="none" />
      </g>
      <path className={s.crumb} d="M37 44l-3 2m14-2 2 2m-3 4 1 1" stroke="#c87c38" strokeWidth="2" />
    </>}
  </svg>
}
