import { memo, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref, type RefObject } from 'react'
import type { DeskTask, ProjectActivity, RestPose } from '../../shared/activity'
import { aimTreat, lookAt as gaze, type PetSide } from '../lib/catMotion'
import { rainy } from '../lib/deskEnvironment'
import type { CatMood } from '../lib/useCatInteraction'
import type { CatAction } from '../../shared/deskCat'
import CatMotion from './CatMotion'
import CatFace from './CatFace'
import { Body, Nap, Paws, Yarn } from './CatRest'
import CatOutfit from './CatOutfit'
import MusicNotes from './MusicNotes'
import { stretchStyle } from '../lib/useWorkStretch'
import { microDuration, useDeskMotion, type Micro } from '../lib/useDeskMotion'
import DeskRoom, { type RoomProps } from './DeskRoom'
import { Book, Checklist, DeskLamp, Garden, Laptop, Launch, Notebook, PaperPlane, RecordPlayer } from './DeskScenes'
import s from './DeskCat.module.css'

export type DeskActivity = 'article' | ProjectActivity['kind']
export type HomeTask = DeskTask | 'writing'
const Room = memo(DeskRoom)

const scenes = {
  article: 'reading', created: 'gardening', push: 'sending', updated: 'sending', release: 'launch',
} as const satisfies Record<DeskActivity, string>

interface DeskCatProps {
  activity?: DeskActivity
  ref?: Ref<SVGSVGElement>
  attention?: CatAction
  open?: boolean
  room?: RoomProps
  // Keep the clock, gaze and foreground independent of the chosen framing.
  frame?: { viewBox: string; backdrop?: ReactNode }
  working: boolean
  task?: HomeTask
  rest?: RestPose | 'wake'
  listening?: boolean
  stretching?: boolean
  paused?: boolean
  review?: Micro | 'scene'
  mood?: CatMood
  side?: PetSide
  hint?: CatAction
  glance?: boolean
}

// Leave room for the pupil and its highlight inside each eye.
const lookAt = (x: number, y: number) => gaze(x, y, { radius: 2.35, rotation: 0, shift: 1.8 })

// The flight is in front of the props, but the target moves with the muzzle.
// Only sample during the bite, including if another scene replaces this one.
function Treat({ muzzle, paused }: { muzzle: RefObject<SVGGElement | null>; paused: boolean }) {
  const fish = useRef<SVGGElement>(null)
  useLayoutEffect(() => {
    if (paused) return
    const food = fish.current
    const mouth = muzzle.current
    const flight = food?.getAnimations()[0]
    if (!food || !mouth || !flight) return
    let frame: number
    const follow = () => {
      aimTreat(food, mouth)
      if (flight.playState === 'running') frame = requestAnimationFrame(follow)
    }
    follow()
    return () => cancelAnimationFrame(frame)
  }, [muzzle, paused])
  return <g ref={fish} className={s.fish} data-fish="" stroke="#a95e32" strokeWidth="1.2">
    <path d="M-13 0Q-5-10 7-1L13-5 12 0 13 5 7 1Q-6 10-13 0Z" fill="#f4af62" />
    <path d="M-3-4Q0 0-3 4 M1-2l2 3" />
    <circle cx="-8" cy="-1" r="1.15" fill="#523622" stroke="none" />
  </g>
}

export default function DeskCat({ ref, attention, open = false, room, frame, working, task, rest: requestedRest, listening, stretching, activity, mood, side = 'middle', hint, glance, paused = false, review }: DeskCatProps) {
  const muzzle = useRef<SVGGElement>(null)
  const feeding = mood === 'feed' || mood === 'chewing'
  const petting = mood === 'pet'
  const rest = task ? undefined : requestedRest === 'wake' ? 'wake' : working || listening ? undefined : requestedRest
  // An idle stretch is a single gesture. After a snack the paws stay tucked
  // until the next rest cue instead of replaying the entire stretch.
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    if (rest !== 'stretch') setSettled(false)
    else if (feeding) setSettled(true)
  }, [rest, feeding])
  const sleeping = rest === 'nap' && !feeding
  const stretch = stretching && !mood ? 'work' : rest === 'stretch' && !settled && !feeding ? 'rest' : undefined
  const scene = rest ?? task ?? (working ? 'coding' : listening ? 'listening' : activity && scenes[activity])
  const viewBox = frame?.viewBox ?? (room ? '-24 -4 164 74' : '-14 0 128 74')
  const backdrop = frame ? frame.backdrop : room && <Room {...room} />
  const background = backdrop ?? <path d="M-10 66H111" stroke="#997654" strokeWidth="3" />
  const lamp = room?.light.lamp
  const weather = room?.sky
  const calendar = room?.light.calendar
  const busy = stretch || mood || hint || attention || glance
  const sleepy = room?.light.yawn && !busy && !rest && (!review || review === 'scene')
  const mode = !room || paused || frame || review || busy || open || sleepy ? undefined
    : rest === 'nap' ? 'nap' : rest ? undefined : task === 'writing' ? 'writing'
    : listening ? 'music' : working ? 'work' : 'quiet'
  const sunny = weather === 'clear' && !room?.light.night
  const butterfly = room?.light.season === 'summer' && !room.light.night && (!weather || sunny || weather === 'clouds')
  const idle = useDeskMotion(mode, mode !== 'quiet' ? undefined : butterfly ? 'butterfly' : sunny ? 'glint' : undefined)
  const micro = review ? review === 'scene' ? undefined : review : idle
  const focused = micro === 'wash' || micro === 'loaf' || micro === 'blink' || micro === 'glint' || micro === 'butterfly' || micro === 'pencil'
  const style: CSSProperties & { '--micro'?: string } = micro ? { '--micro': microDuration[micro] + 'ms' } : stretching ? stretchStyle : {}
  const reaction = rest || busy || open || sleepy || focused ? undefined
    : rainy(weather) || weather === 'snow' ? 'window'
    : sunny ? 'sun'
    : weather === 'overcast' || weather === 'fog' ? 'cloud' : undefined
  const laptop = !scene || scene === 'coding' || scene === 'sending' || scene === 'wake'
  const motion = [scene, stretch, listening, reaction, sleepy, hint, feeding ? 'feed' : mood, micro].join('/')
  const pose = attention ? lookAt(attention === 'pet' ? 0 : 96, 110)
    : glance ? lookAt(80, 132) : feeding ? lookAt(70, 69)
    : petting ? lookAt(side === 'left' ? 6 : side === 'right' ? 58 : 32, 16)
    : scene === 'yarn' ? lookAt(80, 52) : scene === 'gardening' ? lookAt(80, 28)
    : scene === 'testing' ? lookAt(73, 49) : scene === 'deploying' ? lookAt(76, 22)
    : scene === 'writing' ? lookAt(59, 70) : scene === 'reading' ? lookAt(51, 58) : scene === 'sending' || scene === 'launch' ? lookAt(88, 24)
    : working ? lookAt(68, 58) : lookAt(81, 49)
  return <svg ref={ref} className={s.cat} data-scene={scene} data-attention={attention} data-working={working && !mood || undefined} data-open={open || undefined}
    data-stretching={stretch} style={style} data-music={listening || undefined} data-paused={paused || undefined}
    data-micro={micro} data-ambient={!!room && !frame || undefined}
    data-pet={petting ? side : undefined} data-chewing={mood === 'chewing' || undefined} data-mood={feeding ? 'feed' : mood} data-hint={hint} viewBox={viewBox} aria-hidden="true" fill="none" strokeLinejoin="round" strokeLinecap="round">
    {background}
    {lamp && <DeskLamp />}
    {listening && <MusicNotes solo={scene === 'listening'} />}
    {(rest === 'nap' || rest === 'wake') && <Nap />}
    {rest === 'nap' && (calendar?.special === 'christmas' || calendar?.special === 'birthday') && <g transform="translate(-31 49)" data-bedside="">
      <CatOutfit calendar={calendar} />
    </g>}
    <CatMotion pose={motion} paused={paused || !!review}>
      <Body />
      <g className={s.gesture} data-head="" data-joint="">
        <g className={s.head} data-joint="" data-glance={glance || undefined} data-sleepy={sleepy || undefined}>
          <g transform="translate(9 0)" data-face="" data-joint="" data-reaction={reaction}>
            <CatFace crossfade={false} sleeping={sleeping} squint={micro === 'blink' || micro === 'wash' || micro === 'loaf'}
              blink={petting || !!stretch && !mood || mood === 'chewing' || mood === 'happy'} pose={pose} />
            <g ref={muzzle} data-muzzle="" transform={`translate(${32 + pose.faceShift.x} ${43 + pose.faceShift.y})`}>
              {micro === 'wash' && <path className={s.groom} d="M-1.8 0Q-2 5.6.4 5.5Q2.4 5.4 1.8 0Z" fill="#ec7d85" stroke="#ab4d48" strokeWidth=".6" />}
              {feeding && <>
                <ellipse className={s.bite} rx="2.8" ry="2.1" fill="#934535" />
                <path className={s.tongue} data-lick="" d="M-2 0Q-2.6 5 0 5.3Q2.5 5 2 0Z" fill="#ed797c" stroke="#b55251" strokeWidth=".55" />
                <path className={s.crumb} d="M-4 1l-2 1m10-1 2 2m-3 2 1 1" stroke="#c87c38" strokeWidth="1.5" />
              </>}
            </g>
            {sleepy && <g className={s.yawn} data-yawn="">
              <path d="M17 32q5 5 10 0m10 0q5 5 10 0" stroke="#352837" strokeWidth="1.8" />
              <g transform={`translate(${pose.faceShift.x} ${pose.faceShift.y})`}><g className={s.mouth}>
                <path d="M27 44C27 40 37 40 37 44C37 55 27 55 27 44Z" fill="#753c36" />
                <path d="M28 48q4-3.5 8 0q-4 7-8 0" fill="#ff9583" />
              </g></g>
            </g>}
            {rest !== 'nap' && <CatOutfit calendar={calendar} listening={listening} />}
            {(petting || mood === 'chewing') && <g fill="#f69273" opacity=".75">
              <ellipse cx="19" cy="37" rx="3.4" ry="1.7" /><ellipse cx="45" cy="37" rx="3.4" ry="1.7" />
            </g>}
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
      <Paws stretching={!!stretch} tucked={micro === 'loaf'} />
    </CatMotion>
    {laptop && <g className={s.screen} data-screen="" transform="translate(15 0) scale(.86 1)"><Laptop working={working} /></g>}
    {scene === 'yarn' && <Yarn />}
    {petting && <g transform={side === 'left' && !sleeping && !calendar?.festivals.length ? 'translate(6 16)' : 'translate(79 12)'}>
      <path className={s.heart} d="M0 5C-11-2-3-8 0-3C3-8 11-2 0 5Z" fill="#ff837b" />
    </g>}
    {micro === 'glint' && <g className={s.glint} data-glint="">
      <ellipse rx="5" ry="2.2" fill="#ffe399" opacity=".42" />
      <ellipse rx="2.5" ry="1.25" fill="#fff7bb" />
    </g>}
    {feeding && <Treat muzzle={muzzle} paused={paused || !!review} />}
  </svg>
}
