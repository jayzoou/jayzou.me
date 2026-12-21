import { useEffect, useId, useState } from 'react'
import DeskRoom, { type RoomProps } from './DeskRoom'
import DeskMoon from './DeskMoon'
import s from './DeskYard.module.css'

// Keep the outgoing scenery only during a change of location. Neither
// the initial room nor a frame inspection has an entrance animation.
export default function DeskBackdrop({ outside, instant, ...room }: RoomProps & { outside: boolean; instant: boolean }) {
  const [previous, setPrevious] = useState(outside)
  useEffect(() => {
    if (previous === outside) return
    if (instant || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPrevious(outside)
      return
    }
    const timer = window.setTimeout(() => setPrevious(outside), 300)
    return () => window.clearTimeout(timer)
  }, [outside, previous, instant])
  const changing = !instant && previous !== outside
  return <>
    {(outside || changing) && <g className={changing ? outside ? s.arrive : s.leave : undefined}><DeskYard {...room} /></g>}
    {(!outside || changing) && <g className={changing ? outside ? s.leave : s.arrive : undefined}><DeskRoom {...room} /></g>}
  </>
}

function DeskYard({ light, sky }: RoomProps) {
  const id = useId()
  const url = (name: string) => 'url(#' + id + name + ')'
  const { period, night, calendar, season, moon } = light
  const porch = sky === 'drizzle'
  const cloudy = porch || sky === 'fog' || sky === 'overcast'
  const warm = period === 'sunset' || period === 'dawn'
  const mist = night ? '#27355c' : cloudy ? '#697d8e' : warm ? '#b57d8d' : '#5397bc'
  const horizon = night ? '#635774' : cloudy ? '#b4c6c8' : warm ? '#ffb373' : '#ffe5ab'
  const wall = night ? '#6e6371' : warm ? '#dfa773' : '#d0ae79'
  const door = night ? '#254555' : '#417972'
  const hedge = night ? '#25444a' : '#427158'
  const leaf = night ? '#31564a' : cloudy ? '#57846b' : '#688b45'
  const grass = night ? '#618160' : cloudy ? '#92ae7c' : warm ? '#d0c06a' : '#abcf76'
  const occasion = calendar.special ?? calendar.festivals[0]
  return <g className={s.yard} data-yard={period} data-day={calendar.kind} data-season={season}
    data-weather={sky} data-night={night || undefined}>
    <defs>
      <linearGradient id={id + 'sky'} x2="0" y2="1">
        <stop stopColor={mist} /><stop offset="1" stopColor={horizon} />
      </linearGradient>
      <linearGradient id={id + 'lawn'} x2="0.13" y2="1">
        <stop stopColor={leaf} /><stop offset=".55" stopColor={grass} /><stop offset="1" stopColor={leaf} />
      </linearGradient>
      <linearGradient id={id + 'door'} x2="1" y2="1">
        <stop stopColor={door} /><stop offset="1" stopColor="#295b5e" />
      </linearGradient>
      <linearGradient id={id + 'pane'} x2="0" y2="1">
        <stop stopColor={night || warm ? '#ffad42' : '#e9c072'} /><stop offset="1" stopColor="#ffe4a1" />
      </linearGradient>
      <path id={id + 'tuft'} d="M-3-2Q0-1 0 1Q.2-2 3-4M0 1Q2-1 4 0" strokeWidth="1.3" />
    </defs>
    <path d="M-19 52V36Q-18 22-6 23Q-2 7 15 10C29-2 51 10 64 6Q80 1 98 6V53Z" fill={url('sky')} opacity=".86" />
    {night ? moon && !cloudy && <g transform="translate(69 14) scale(.57)"><DeskMoon lit={moon.lit} waning={moon.degrees > 180} glow /></g> : <path d="M55 16q2-4 6-3a5 5 0 0 1 9 .3q5-.8 6 2.7Z" fill="#fff5d6" opacity=".62" />}
    <path d="M-21 52Q-23 43-17 41C-21 29-9 27-5 32Q2 21 12 35C13 28 26 23 37 33Q51 27 54 42Q60 30 70 37C70 29 85 28 87 38L100 52Z" fill={hedge} />
    <path d="M-22 54Q-22 44-14 46Q-8 39 2 45Q5 36 23 46L51 46Q58 40 67 46Q72 39 83 44V55Z" fill={leaf} />
    <path d="M81 48V6Q81 1 86 1H127Q133 1 133 6V50Z" fill={wall} />
    <path d="M81 12L126 1H86Q81 1 81 6ZM81 34V50H133V39L115 29Z" fill="#915933" opacity=".18" />
    <path data-door="" d="M89 47V10Q89 6 93 6H120Q124 6 124 10V47" fill="#355457" stroke={night ? '#9d8262' : '#fce3ae'} strokeWidth="2.6" />
    <path d="M92 47V11Q92 9 94 9H119Q121 9 121 11V47Z" fill={url('door')} />
    <rect x="97.5" y="13.5" width="18" height="13" rx="1.8" fill={url('pane')} />
    <path d="M106.5 13V27M97 20H116" stroke="#35625f" strokeWidth="1.7" />
    <path d="M98 31V41H115V31Z" fill="#194e51" stroke="#68958b" strokeWidth=".9" />
    <circle cx="117" cy="29.7" r="2.3" fill="#874e23" /><circle cx="116.6" cy="29" r="2.15" fill="#ffcb64" /><circle cx="116" cy="28.3" r=".7" fill="#ffefb3" />
    <path data-lawn="" d="M-21 51Q-12 49 11 51Q35 48 71 50Q95 47 133 50Q143 56 132 62Q117 68 55 68Q-19 68-22 59Q-24 55-21 51Z" fill={url('lawn')} />
    <path d="M85 49H128V53Q127 54 125 54H86Z" fill="#976f50" />
    <path d="M85 49L89 46H124L128 49Z" fill="#ffe1a4" stroke="#ffe1a4" strokeWidth="1.4" />
    <path d="M72 53Q67 46 76 46Q75 40 81 41Q87 41 87 47Q94 47 91 53Z" fill={hedge} />
    <path d="M123 54Q120 49 126 48Q125 42 130 42Q137 43 135 48Q140 48 137 54Z" fill={hedge} />
    {!porch && <path d="M-16 56Q-1 53 4 54M82 58Q96 55 110 57M114 62H121" stroke="#d5e78c" strokeWidth="1.8" opacity={night ? .2 : .68} />}
    {!porch && <g stroke="#467650"><use href={'#' + id + 'tuft'} x="-13" y="60" /><use href={'#' + id + 'tuft'} x="95" y="64" /><use href={'#' + id + 'tuft'} x="129" y="58" /></g>}
    <g fill="#fff1ac"><circle cx="82" cy="45" r="1.25" /><circle cx="78" cy="48" r="1" /><circle cx="131" cy="46" r="1.1" /></g>
    {(night || warm) && <g data-porch-light="">
      <radialGradient id={id + 'light'}>
        <stop stopColor="#ffc168" stopOpacity=".48" /><stop offset="1" stopColor="#ffb64d" stopOpacity="0" />
      </radialGradient>
      <ellipse cx="106" cy="23" rx="31" ry="32" fill={url('light')} />
      <ellipse cx="105" cy="53" rx="34" ry="10" fill={url('light')} />
    </g>}
    {occasion && <g data-occasion={occasion} transform="translate(106 34)">
      <path d="M-7-2Q0 1 7-2" stroke="#ffcd70" />
      <path d="M-8-2l4 1-3 4Zm6 1h4L0 4Zm6 0 4-1-1 5Z" fill="#f36b57" />
    </g>}
    {night && !cloudy && <g className={s.flies} data-fireflies="" fill="#f7f68f">
      <circle cx="-9" cy="25" r="1.2" /><circle cx="72" cy="33" r="1.3" /><circle cx="132" cy="39" r=".9" />
    </g>}
    {porch && <g data-porch="">
      <path d="M-19 50H119L126 64Q86 69-14 65Z" fill="#a78a70" />
      <path d="M-15 54H118M-12 61H122M13 55L11 60M91 55L94 60" stroke="#72574d" strokeWidth=".9" />
      <path d="M-16 1H124L131 6H-21Z" fill="#6f837c" />
      <path d="M-19 6H130" stroke="#c4996b" strokeWidth="2" />
      <path className={s.rain} d="M-14 9l-3 8m14 7-3 8M8 13l-2 6m72-7-3 10m-4 6-2 8m68-20-2 8m4 5-2 5" stroke="#bad4e6" strokeWidth="1.1" />
    </g>}
  </g>
}
