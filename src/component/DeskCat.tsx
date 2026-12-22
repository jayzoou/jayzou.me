import { memo, useEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from 'react'
import type { DeskTask, ProjectActivity, RestPose } from '../../shared/activity'
import { playDuration, lookAt as gaze, type PetSide } from '../lib/catMotion'
import { rainy } from '../lib/deskEnvironment'
import { PetHand, Treat } from './CatPlay'
import play from './CatPlay.module.css'
import poses from './DeskPoses.module.css'
import type { CatAction } from '../../shared/deskCat'
import type { CatHint } from '../content/catMood'
import CatMotion from './CatMotion'
import CatFace from './CatFace'
import { Body, Nap, Paws, Yarn } from './CatRest'
import CatOutfit, { type Outfit } from './CatOutfit'
import MusicNotes from './MusicNotes'
import { stretchStyle } from '../lib/useWorkStretch'
import { microDuration, useDeskMotion, type Micro } from '../lib/useDeskMotion'
import type { RoomProps } from './DeskRoom'
import { yardDuration, type YardPlay } from '../lib/deskYard'
import DeskBackdrop from './DeskYard'
import { Belly, YardToys } from './CatYardPlay'
import yardStyles from './CatYardPlay.module.css'
import { Book, Checklist, DeskLamp, Garden, Laptop, Launch, Notebook, PaperPlane, RecordPlayer } from './DeskScenes'
import s from './DeskCat.module.css'

export type DeskActivity = 'article' | ProjectActivity['kind']
export type HomeTask = DeskTask | 'writing'
const Backdrop = memo(DeskBackdrop)

const scenes = {
  article: 'reading', created: 'gardening', push: 'sending', updated: 'sending', release: 'launch',
} as const satisfies Record<DeskActivity, string>

interface DeskCatProps {
  activity?: DeskActivity
  ref?: Ref<SVGSVGElement>
  attention?: CatAction
  open?: boolean
  room?: RoomProps
  yard?: YardPlay & { micro?: Micro }
  // Keep the clock, gaze and foreground independent of the chosen framing.
  frame?: { viewBox: string; backdrop?: ReactNode }
  working: boolean
  task?: HomeTask
  rest?: RestPose | 'wake'
  listening?: boolean
  stretching?: boolean
  paused?: boolean
  review?: Micro | 'scene'
  portrait?: 'A' | 'B' | 'C' | 'D'
  mood?: CatAction
  side?: PetSide
  hint?: CatHint
  glance?: boolean
}

// Leave room for the pupil and its highlight inside each eye.
const lookAt = (x: number, y: number) => gaze(x, y, { radius: 2.35, rotation: 0, shift: 1.8 })
// For airborne toys the animation moves both pupils from their own centres.
const tracking = gaze(32, 36, { radius: 0, rotation: 0, shift: 0 })

export default function DeskCat({ ref, attention, open = false, room, yard, frame, portrait = room && !frame ? 'D' : undefined, working, task, rest: requestedRest, listening, stretching, activity, mood, side = 'middle', hint, glance, paused = false, review }: DeskCatProps) {
  const lively = !!portrait && portrait !== 'A'
  const face = useRef<SVGGElement>(null)
  const muzzle = useRef<SVGGElement>(null)
  const feeding = mood === 'feed'
  const petting = mood === 'pet'
  const rest = task ? undefined : requestedRest === 'wake' ? 'wake' : working || listening ? undefined : requestedRest
  // An idle stretch is a single gesture. After play the paws stay tucked
  // until the next rest cue instead of replaying the entire stretch.
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    if (rest !== 'stretch') setSettled(false)
    else if (mood) setSettled(true)
  }, [rest, mood])
  const sleeping = rest === 'nap'
  const stretch = mood ? undefined : stretching ? 'work' : rest === 'stretch' && !settled ? 'rest' : undefined
  const scene = rest ?? task ?? (working ? 'coding' : listening ? 'listening' : yard ? 'yard' : activity && scenes[activity])
  const outside = scene === 'yard'
  const game = outside && !mood ? yard?.action : undefined
  const viewBox = frame?.viewBox ?? (room ? '-24 -4 164 74' : '-14 0 128 74')
  const backdrop = frame ? frame.backdrop : room && <Backdrop {...room} outside={outside} instant={!!review || paused} />
  const background = backdrop ?? <path d="M-10 66H111" stroke="#997654" strokeWidth="3" />
  const lamp = room?.light.lamp
  const weather = room?.sky
  const calendar = room?.light.calendar
  const hat = calendar?.special === 'christmas' || calendar?.special === 'birthday' ? calendar.special : undefined
  const outfit = sleeping ? undefined : hat ?? (listening ? 'headphones' : undefined)
  // Keep the same contact point for the stroke. A new track can change the
  // scene immediately without moving the hand from the crown to the cheek.
  const [covered, setCovered] = useState<Outfit | undefined>(outfit)
  if (!petting && covered !== outfit) setCovered(outfit)
  const spot = !covered && side === 'middle' ? 'crown' : !covered && side.endsWith('-ear') ? 'ear' : 'cheek'
  const right = side.startsWith('right')
  const busy = stretch || mood || hint || attention || glance
  const automatic = room && !outside && !paused && !frame && !review && !busy && !open && (!rest || sleeping)
  const sunny = weather === 'clear' && !room?.light.night
  const butterfly = room?.light.season === 'summer' && !room.light.night && (!weather || sunny || weather === 'clouds')
  const detail = room?.light.yawn ? 'yawn' : working || listening || rest ? undefined
    : butterfly ? 'butterfly' : sunny ? 'glint' : undefined
  const yawnCue = hint === 'yawn' && !paused && !mood && !stretch && !rest && !open
  const idle = useDeskMotion(automatic || yawnCue ? scene : undefined, detail, listening, yawnCue)
  const micro = review ? review === 'scene' ? undefined : review : outside ? yard?.micro : idle
  const sleepy = micro === 'yawn'
  const squint = micro === 'wash' || micro === 'loaf' || micro === 'blink'
  const focused = squint || micro === 'glint' || micro === 'butterfly' || micro === 'pencil'
  const style: CSSProperties & { '--micro'?: string; '--play-time'?: string; '--game'?: string; '--kick'?: number } = mood
    ? { '--play-time': playDuration + 'ms' }
    : game ? { '--game': yardDuration[game] + 'ms', '--kick': yard?.from ?? 0 }
    : micro ? { '--micro': microDuration[micro] + 'ms' } : stretching ? stretchStyle : {}
  const reaction = hint === 'window' ? 'window'
    : outside || rest || busy || open || sleepy || focused ? undefined
    : rainy(weather) || weather === 'snow' ? 'window'
    : sunny ? 'sun'
    : weather === 'overcast' || weather === 'fog' ? 'cloud' : undefined
  const laptop = !scene || scene === 'coding' || scene === 'sending' || scene === 'wake'
  // Isolated ear, paw and tail twitches start and end at rest. No full
  // skeleton snapshot is needed unless the gesture is interrupted.
  const motion = [scene, game, stretch, listening, reaction, hint, mood, focused || sleepy ? micro : ''].join('/')
  const pose = attention ? lookAt(attention === 'pet' ? 0 : 96, 110)
    : glance ? lookAt(80, 132) : feeding ? lookAt(78, 58)
    : petting ? lookAt(spot === 'crown' ? 32 : right ? 64 : 0, spot === 'cheek' ? 39 : 6)
    : hint === 'window' ? lookAt(92, 8) : hint === 'tilt' ? tracking
    : game === 'catch' || game === 'leaf' ? tracking : outside ? lookAt(63, 57)
    : scene === 'yarn' ? lookAt(80, 52) : scene === 'gardening' ? lookAt(80, 28)
    : scene === 'testing' ? lookAt(73, 49) : scene === 'deploying' ? lookAt(76, 22)
    : scene === 'writing' ? lookAt(59, 70) : scene === 'reading' ? lookAt(51, 58) : scene === 'sending' || scene === 'launch' ? lookAt(88, 24)
    : working ? lookAt(68, 58) : lookAt(81, 49)
  const classes = [s.cat, lively && poses.lively, outside && yardStyles.outside].filter(Boolean).join(' ')
  return <svg ref={ref} className={classes} data-portrait={portrait} data-scene={scene} data-attention={attention} data-working={working && !mood || undefined} data-open={open || undefined}
    data-game={game}
    data-stretching={stretch} style={style} data-music={listening || undefined} data-paused={paused || undefined}
    data-micro={micro} data-ambient={!!room && !frame || undefined}
    data-pet={petting ? side : undefined} data-rub={petting ? spot === 'crown' ? 'middle' : right ? 'right' : 'left' : undefined}
    data-mood={mood} data-hint={hint} viewBox={viewBox} aria-hidden="true" fill="none" strokeLinejoin="round" strokeLinecap="round">
    {background}
    {lamp && <DeskLamp />}
    {listening && <MusicNotes solo={scene === 'listening'} />}
    {(rest === 'nap' || rest === 'wake') && <Nap />}
    {sleeping && hat && <g transform="translate(-31 49)" data-bedside="">
      <CatOutfit kind={hat} />
    </g>}
    <CatMotion pose={motion} paused={paused || !!review}>
      <Body />
      {game === 'roll' && <Belly />}
      <g className={s.gesture} data-head="" data-joint="">
        <g className={s.head} data-joint="" data-glance={glance || undefined} data-sleepy={sleepy || undefined}
          data-squint={squint || (!!stretch && !mood) || undefined}>
          <g ref={face} transform="translate(9 0)" data-face="" data-joint="" data-reaction={reaction}>
            <CatFace crossfade={false} clipEyes={!!room || !!mood} sleeping={sleeping}
              blink={!!stretch && !mood || petting} pose={pose} />
            <g ref={muzzle} data-muzzle="" transform={`translate(${32 + pose.faceShift.x} ${43 + pose.faceShift.y})`}>
              {micro === 'wash' && <path className={s.groom} d="M-1.8 0Q-2 5.6.4 5.5Q2.4 5.4 1.8 0Z" fill="#ec7d85" stroke="#ab4d48" strokeWidth=".6" />}
              {feeding && <path className={play.bite} data-bite="" d="M-3-.4Q0 .6 3-.4Q1 4.2-1 2.7Q-2.4 2-3-.4" fill="#8f4939" />}
            </g>
            {sleepy && <g className={s.yawn} data-yawn="">
              <path d="M17 32q5 5 10 0m10 0q5 5 10 0" stroke="#352837" strokeWidth="1.8" />
              <g transform={`translate(${pose.faceShift.x} ${pose.faceShift.y})`}><g className={s.mouth}>
                <path d="M27 44C27 40 37 40 37 44C37 55 27 55 27 44Z" fill="#753c36" />
                <path d="M28 48q4-3.5 8 0q-4 7-8 0" fill="#ff9583" />
              </g></g>
            </g>}
            {!sleeping && covered && <CatOutfit kind={covered} />}
          </g>
        </g>
      </g>
      <g className={s.props}>
        {laptop && <path d="M27 63h67" stroke="#9a9b98" strokeWidth="4" />}
        {scene === 'reading' && <g transform="translate(23 7) scale(.78 .88)"><Book /></g>}
        {scene === 'writing' && <g transform="translate(22 0) scale(.77 1)"><Notebook /></g>}
        {scene === 'testing' && <Checklist />}
        {scene === 'listening' && <RecordPlayer />}
        {scene === 'gardening' && <Garden />}
        {(scene === 'launch' || scene === 'deploying') && <Launch deploying={scene === 'deploying'} />}
        {!lamp && (laptop || scene === 'writing' || scene === 'reading') && <>
          <path d="M107 55q8 0 0 6" stroke={backdrop ? '#bad9cb' : '#c48f64'} strokeWidth="2" />
          <path d="M97 53h11v9q-5 5-11 0Z" fill={backdrop ? '#95c9bf' : '#c48f64'} />
          {backdrop && <path d="M98 54h9" stroke="#f8edce" strokeWidth="1.6" />}
          <path className={s.steam} d="M101 49c-5-4 4-5 0-10m4 10c-3-3 4-4 1-7" stroke="#b3b2ab" strokeWidth="1.4" />
        </>}
        {scene === 'sending' && <PaperPlane />}
      </g>
      {scene === 'yarn' && <Yarn />}
      {outside && <YardToys action={game} />}
      <Paws stretching={!!stretch} tucked={micro === 'loaf'} />
    </CatMotion>
    {laptop && <g className={s.screen} data-screen="" transform="translate(15 0) scale(.86 1)"><Laptop working={working} /></g>}
    {petting && <PetHand anchor={face} spot={spot} right={right} paused={paused || !!review} />}
    {petting && !sleeping && spot === 'crown' && <g transform="translate(79 12) scale(.78)">
      <path className={s.heart} d="M0 5C-11-2-3-8 0-3C3-8 11-2 0 5Z" fill="#ff837b" />
    </g>}
    {micro === 'glint' && <g className={s.glint} data-glint="">
      <ellipse rx="5" ry="2.2" fill="#ffe399" opacity=".42" />
      <ellipse rx="2.5" ry="1.25" fill="#fff7bb" />
    </g>}
    {feeding && <Treat anchor={muzzle} paused={paused || !!review} />}
  </svg>
}
