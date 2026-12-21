import type { Ref } from 'react'
import type { DeskTask, ProjectActivity, RestPose } from '../../shared/activity'
import { lookAt } from '../lib/catMotion'
import { rainy } from '../lib/deskEnvironment'
import type { CatMood } from '../lib/useCatInteraction'
import type { CatAction } from '../../shared/deskCat'
import CatFace from './CatFace'
import CatRest from './CatRest'
import CatOutfit, { Hoodie } from './CatOutfit'
import MusicNotes from './MusicNotes'
import StretchPaws from './StretchPaws'
import { stretchStyle } from '../lib/useWorkStretch'
import DeskRoom, { type RoomProps } from './DeskRoom'
import { Book, Checklist, DeskLamp, Garden, Laptop, Launch, Notebook, PaperPlane, RecordPlayer } from './DeskScenes'
import s from './DeskCat.module.css'

export type DeskActivity = 'article' | ProjectActivity['kind']
export type HomeTask = DeskTask | 'writing'

const scenes = {
  article: 'reading', created: 'gardening', push: 'sending', updated: 'sending', release: 'launch',
} as const satisfies Record<DeskActivity, string>

interface DeskCatProps {
  activity?: DeskActivity
  ref?: Ref<SVGSVGElement>
  attention?: CatAction
  open?: boolean
  room?: RoomProps
  working: boolean
  task?: HomeTask
  rest?: RestPose | 'wake'
  listening?: boolean
  stretching?: boolean
  mood?: CatMood
  hint?: CatAction
  glance?: boolean
}

export default function DeskCat({ ref, attention, open = false, room, working, task, rest, listening, stretching, activity, mood, hint, glance }: DeskCatProps) {
  const scene = task ?? (working ? 'coding' : listening ? 'listening' : activity && scenes[activity])
  const viewBox = room ? '-18 -21 164 96' : '0 0 116 74'
  const background = room ? <DeskRoom {...room} /> : <path d="M6 66H111" stroke="#997654" strokeWidth="3" />
  const lamp = room?.light.lamp
  const weather = room?.sky
  const calendar = room?.light.calendar
  const outfit = <CatOutfit calendar={calendar} snow={weather === 'snow'} listening={listening} />
  if (rest && !mood) {
    return <svg ref={ref} className={s.cat} data-scene={rest} data-working={working || undefined} viewBox={viewBox}
      aria-hidden="true" fill="none" strokeLinejoin="round" strokeLinecap="round">
      {background}
      {lamp && <DeskLamp />}
      <CatRest pose={rest} outfit={outfit} casual={calendar?.casual} />
    </svg>
  }
  const sleepy = room?.light.yawn && !stretching && !mood && !hint && !attention && !glance
  const reaction = stretching || mood || hint || attention || glance || open ? undefined
    : rainy(weather) || weather === 'snow' ? 'window'
    : weather === 'clear' && !room?.light.night ? 'sun'
    : weather === 'overcast' || weather === 'fog' ? 'cloud' : undefined
  const laptop = !scene || scene === 'coding' || scene === 'sending'
  const feeding = mood === 'feed' || mood === 'chewing'
  const pose = attention ? lookAt(attention === 'pet' ? 0 : 96, 110)
    : glance ? lookAt(80, 132) : feeding ? lookAt(80, 78)
    : scene === 'testing' ? lookAt(73, 49) : scene === 'deploying' ? lookAt(76, 22)
    : scene === 'writing' ? lookAt(59, 70) : scene === 'reading' ? lookAt(51, 58) : scene === 'sending' || scene === 'launch' ? lookAt(88, 24)
    : working ? lookAt(68, 58) : lookAt(81, 49)
  return <svg ref={ref} className={s.cat} data-scene={scene} data-attention={attention} data-working={working && !mood || undefined} data-open={open || undefined}
    data-stretching={stretching || undefined} style={stretching ? stretchStyle : undefined} data-music={listening || undefined}
    data-mood={feeding ? 'feed' : mood} data-hint={hint} viewBox={viewBox} aria-hidden="true" fill="none" strokeLinejoin="round" strokeLinecap="round">
    {background}
    {lamp && <DeskLamp />}
    {listening && <MusicNotes solo={scene === 'listening'} stretching={stretching} />}
    <g className={s.tail}>
      <path d="M30 59C8 69 6 43 14 48" stroke="#f5a623" strokeWidth="7" />
      <path d="M13 58l5-3m-1 7 3-5" stroke="#c97a30" strokeWidth="2" />
    </g>
    <g className={s.torso}>
      <path d="M21 64Q22 40 40 40Q58 40 61 64Z" fill="#f5a623" />
      <path d="M31 64Q31 48 42 48Q52 48 54 64" fill="#ffe0b2" />
      {calendar?.casual && <Hoodie />}
    </g>
    {stretching && <StretchPaws casual={calendar?.casual} />}
    <g className={s.gesture} key={scene}>
      <g className={s.head} data-glance={glance || undefined} data-sleepy={sleepy || undefined}>
        <g transform="translate(9 0)" data-reaction={reaction}>
          <CatFace hovered={mood ? mood === 'pet' : open && !working && !attention && !glance}
            blink={stretching || mood === 'chewing' || mood === 'happy' || scene === 'listening' && !attention && !glance && !feeding} pose={pose} />
          {sleepy && <g className={s.yawn} data-yawn="">
            <path d="M17 32q5 5 10 0m10 0q5 5 10 0" stroke="#352837" strokeWidth="1.8" />
            <g className={s.mouth}>
              <path d="M27 44C27 40 37 40 37 44C37 55 27 55 27 44Z" fill="#753c36" />
              <path d="M28 48q4-3.5 8 0q-4 7-8 0" fill="#ff9583" />
            </g>
          </g>}
          {outfit}
          {(mood === 'pet' || mood === 'chewing') && <g fill="#f69273" opacity=".75">
            <ellipse cx="19" cy="37" rx="3.4" ry="1.7" /><ellipse cx="45" cy="37" rx="3.4" ry="1.7" />
          </g>}
        </g>
      </g>
    </g>
    <g className={s.props}>
      {laptop && <path d="M31 63h56" stroke="#9a9b98" strokeWidth="4" />}
      {scene === 'reading' && <Book />}
      {scene === 'writing' && <Notebook />}
      {scene === 'testing' && <Checklist />}
      {scene === 'listening' && <RecordPlayer />}
      {scene === 'gardening' && <Garden />}
      {(scene === 'launch' || scene === 'deploying') && <Launch deploying={scene === 'deploying'} />}
      <g className={s.paws} fill="#ffd5a0" stroke="#c97a30" strokeWidth=".6">
        <ellipse className={s.left} cx="35" cy="60" rx="6.3" ry="3.8" />
        {scene !== 'writing' && scene !== 'testing' && <ellipse className={s.right} cx="49" cy="60" rx="6.3" ry="3.8" />}
      </g>
      {laptop && <Laptop working={working} />}
      {!lamp && (laptop || scene === 'writing' || scene === 'reading' || scene === 'testing') && <>
        <path d="M107 55q8 0 0 6" stroke={room ? '#bad9cb' : '#c48f64'} strokeWidth="2" />
        <path d="M97 53h11v9q-5 5-11 0Z" fill={room ? '#95c9bf' : '#c48f64'} />
        {room && <path d="M98 54h9" stroke="#f8edce" strokeWidth="1.6" />}
        <path className={s.steam} d="M101 49c-5-4 4-5 0-10m4 10c-3-3 4-4 1-7" stroke="#b3b2ab" strokeWidth="1.4" />
      </>}
      {scene === 'sending' && <PaperPlane />}
    </g>
    {room ? <path className={s.spark} d="M12 6q1 4 4 4-3 1-4 4-1-3-4-4 3 0 4-4" fill="#ffe89e" /> :
      <path className={s.spark} d="M15 13v8m-4-4h8M75 8v5m-2.5-2.5h5" stroke="#ffbf70" strokeWidth="1.5" />}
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
