import type { Season } from '../lib/deskNature'
import s from './DeskRoom.module.css'

function Blossom() {
  return <g>
    <path d="M0-3C1-8 8-4 4-1C9 1 4 7 1 4C-1 9-6 5-4 1C-9 0-6-6-2-3Q-1-5 0-3" fill="#ffdfdf" />
    <circle r="1.9" fill="#ee7c97" />
    <circle r=".85" fill="#ffe397" />
  </g>
}

function Maple() {
  return <path d="M0-7L2-3 5-5 4-1 7-1 3 3 4 5 0 4-4 5-3 3-7-1-4-1-5-5-2-3Z" />
}

// Draw in window coordinates, behind the glass and any precipitation.
// Leave a clear path for the sun and moon across the right pane.
function Branch({ season }: { season: Season }) {
  return <>
    <path d="M55 8Q69-6 80-6L92-13M65-1L68-13M75-5L85 2" stroke="#764439" strokeWidth="2.5" />
    {season === 'winter' ? <g>
      <path d="M56-13L83-13 69-8 76-6 64-4 69 0 55 5M74-12L91-11 83-8 89-4 78-7 80-3 73-6" fill="#3d827b" />
      <path d="M61-6L70-9M75-11L84-9M58 0L64-3" stroke="#91c6ac" strokeWidth="1.6" />
      <path d="M69-6l3 7m7-7 5 8" stroke="#825346" strokeWidth="1.4" />
      <path d="M69 0h.3m4 2h.3M82 2h.4m3-3h.1" stroke="#f57060" strokeWidth="4.6" />
    </g> : season === 'spring' ? <g>
      <path d="M56-14H85Q83-7 76-8Q74-3 69-6Q66 3 56 2" fill="#e78ca8" />
      <path d="M67-3Q68 5 61 7Q60 1 67-3M80-6Q83-11 91-8Q88-3 80-6" fill="#82ba78" />
      <g transform="translate(61 -6)"><Blossom /></g>
      <g transform="translate(72 -8) scale(.86)"><Blossom /></g>
      <g transform="translate(76 -1) scale(.75)"><Blossom /></g>
      <g transform="translate(86 2) scale(.56)"><Blossom /></g>
    </g> : season === 'summer' ? <g>
      <path d="M55-12H92L79-7Q73 1 66-2Q63 6 55 7" fill="#2c8561" />
      <path d="M68-7Q73-1 65 8Q61 0 68-7M74-7Q82-3 82 5Q73 4 74-7M81-6Q88-10 93-3Q87 1 81-6" fill="#8fce61" />
      <path d="M56 0Q57-9 64-10Q65-2 56 0M70-13Q80-13 81-7Q73-5 70-13" fill="#c2e879" />
    </g> : <g>
      <path d="M56-13H84L74-4 58 3" fill="#b25138" />
      <g transform="translate(62 -4) rotate(23)" fill="#fa853c"><Maple /></g>
      <g transform="translate(74 -8) rotate(35)" fill="#ffd264"><Maple /></g>
      <g transform="translate(84 1) rotate(105) scale(.8)" fill="#e46535"><Maple /></g>
      <g transform="translate(68 4) rotate(155) scale(.7)" fill="#ffba43"><Maple /></g>
    </g>}
  </>
}

const foliage = {
  spring: ['#ca6b8c', '#faadc3', '#ffe7e7'],
  summer: ['#1e7056', '#4cb375', '#b5df62'],
  autumn: ['#b3412c', '#ee7c30', '#ffca5d'],
}

function Treetop({ season }: { season: Season }) {
  if (season === 'winter') return <g>
    <path d="M132 16L125 28H128L121 36H126L122 42H140L138 25Z" fill="#4a8e89" />
    <path d="M132 16L125 28L132 25L138 28M128 29L121 36L130 33" fill="#98cabb" />
    <path d="M119 29L114 37H116L112 42H127L123 37H124Z" fill="#387176" />
  </g>
  const [shade, leaf, tip] = foliage[season]
  return <g>
    <path d="M107 41Q107 33 114 34Q114 26 122 28Q125 20 131 23Q132 15 141 15V41" fill={leaf} />
    <path d="M112 41Q114 37 120 38Q119 30 128 32Q128 25 135 27Q136 20 142 21V41" fill={shade} />
    <path d="M111 36Q112 34 115 35M118 31Q119 28 122 29M128 25H130M135 20H137" stroke={tip} strokeWidth="2.7" />
  </g>
}

function Breeze({ season, night }: { season: Season; night: boolean }) {
  if (season === 'winter') return null
  if (season === 'summer') return night ? <g className={s.fireflies} fill="#fff699">
    <path d="M76 15h.2m29 14h.2m22-11h.2" stroke="#fafa80" strokeOpacity=".25" strokeWidth="5" />
    <circle cx="76" cy="15" r="1.1" /><circle cx="105" cy="29" r="1.2" /><circle cx="127" cy="18" r="1.2" />
  </g> : <g className={s.butterfly} fill="#ffda68" stroke="#ae6d3b" strokeWidth=".5">
    <path d="M0 0Q-6-8-5-1Q-5 2-1 2Q-4 6 0 4Q4 6 2 2Q7 0 5-4Q3-5 0 0" />
    <path d="M0 0v3" strokeWidth="1.3" />
  </g>
  return <g className={s.fall}>
    {season === 'spring' ? <path d="M1 0Q-5-1-2-4Q2-5 1 0M18 17Q22 17 23 13Q18 12 18 17" fill="#ffcee1" />
      : <g transform="scale(.56)" fill="#ffd059"><Maple /></g>}
  </g>
}

export default function WindowSeason({ season, night, calm }: { season: Season; night: boolean; calm: boolean }) {
  return <g data-foliage={season}>
    <g opacity={night ? .7 : 1}>
      <Branch season={season} />
      <Treetop season={season} />
    </g>
    {calm && <Breeze season={season} night={night} />}
  </g>
}
