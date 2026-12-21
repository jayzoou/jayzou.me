import { useId } from 'react'
import type { Sky } from '../../shared/deskWeather'
import { rainy, type DeskEnvironment, type Period } from '../lib/deskEnvironment'
import WindowWeather, { Sunlight } from './WindowWeather'
import WindowSeason from './WindowSeason'
import DeskMoon from './DeskMoon'
import HangingPlant from './HangingPlant'
import DeskDecor from './DeskDecor'
import s from './DeskRoom.module.css'

// Sky, horizon, far hills, city, plaster and timber.
const colors = {
  dawn:      ['#788fd2', '#ffd2ab', '#af91ab', '#706a8a', '#59464a', '#ad7961'],
  morning:   ['#67b5e7', '#fff0ca', '#91bbc3', '#5887a3', '#63534a', '#c38b60'],
  noon:      ['#419edc', '#bfecfa', '#7ebbc7', '#467e9b', '#575252', '#b98159'],
  afternoon: ['#75afe0', '#ffe1ac', '#9ea9b0', '#647f97', '#665047', '#bf8251'],
  sunset:    ['#9262a5', '#ffb475', '#c87074', '#734e70', '#643f42', '#ac6744'],
  evening:   ['#38377e', '#a585c1', '#5c5590', '#333867', '#393449', '#895449'],
  late:      ['#1d295a', '#5273ae', '#3d4a80', '#242d53', '#302f43', '#775042'],
  midnight:  ['#141d41', '#375686', '#283a63', '#192546', '#2b2b38', '#6e493c'],
} satisfies Record<Period, string[]>

function palette({ period, night }: DeskEnvironment, weather?: Sky) {
  if (night && (period === 'dawn' || period === 'sunset')) return colors.evening
  if (night) return colors[period]
  if (rainy(weather)) return ['#475b78', '#91afc1', '#66899c', '#415b78', '#42404b', '#996748']
  if (weather === 'snow') return ['#668bb4', '#e0f2ff', '#95b3cb', '#577ca1', '#50485c', '#ad7457']
  if (weather === 'overcast' || weather === 'fog') return ['#8797ad', '#cbd8df', '#94adba', '#6b8095', '#50505b', '#a77857']
  return period === 'evening' ? colors.sunset : colors[period]
}

const tints = { spring: '#f399af', summer: '#45bec0', autumn: '#ff9540', winter: '#7b9fce' }

function Skyline({ night, hills, city }: { night: boolean; hills: string; city: string }) {
  return <>
    <path d="M52 25 68 14 79 23 95 17 108 26 129 16 144 23V42H52Z" fill={hills} />
    <path d="M52 39V24H68V18H72V27H77V21H81L83 11 86 6 89 12 91 25H95V29H99V19H104V25H108V23H112V28H116L118 18 120 14 123 26H125V22H134V16H143V39Z" fill={city} />
    <path d="M86 3V23M79 31H81M100 21V26M127 25H130" stroke={night ? '#ecb87e' : '#d8f0ef'} opacity=".72" />
    <path d="M56 34H140V42H56Z" fill={hills} />
    <path d="M88 36h9m16 2h6m4-2h7" stroke="#ffebbd" opacity=".54" />
    {night && <path d="M76 29h2m5-3h2m2 3h1m8 2h2m6-2h2m3-4h1m8 2h3m7 3h2m4-5h1" stroke="#ffc481" strokeWidth="1.45" />}
  </>
}

export interface RoomProps {
  light: DeskEnvironment
  sky?: Sky
}

export default function DeskRoom({ light, sky: weather }: RoomProps) {
  const id = useId()
  const url = (part: string) => 'url(#' + id + part + ')'
  const { period, night, orbX, orbY, calendar, season, growth, moon } = light
  const [sky, horizon, hills, city, wall, wood] = palette(light, weather)
  const covered = weather && weather !== 'clear' && weather !== 'clouds'
  return <g data-room={period} data-weather={weather} className={s.room} data-day={calendar.kind}
    data-festivals={calendar.festivals.join(' ') || undefined} data-special={calendar.special} data-season={season}>
    <defs>
      <linearGradient id={id + 'sky'} x2="0" y2="1">
        <stop stopColor={sky} /><stop offset=".76" stopColor={horizon} />
      </linearGradient>
      <linearGradient id={id + 'light'} x1="80%" y1="25%" x2="15%" y2="95%">
        <stop stopColor="#ffe2a2" stopOpacity=".36" /><stop offset="1" stopColor="#ffe3b4" stopOpacity="0" />
      </linearGradient>
      <clipPath id={id + 'glass'}><rect x="58" y="-12" width="79" height="52" rx="4" /></clipPath>
    </defs>
    <rect x="-17" y="-20" width="162" height="90" rx="10" fill={wall} />
    {season && <rect x="-17" y="-20" width="162" height="90" rx="10" fill={tints[season]} opacity={night ? .1 : .19} />}
    <path d="M-16 35H143V65H-16Z" fill="#261d23" opacity=".25" />
    <path d="M-16 35H141" stroke="#1c1623" strokeOpacity=".3" strokeWidth="2" />
    <path d="M-4 40v18m13-18v18m102-19v20m16-20v20m13-20v20" stroke="#ffd692" strokeOpacity=".09" />
    <HangingPlant growth={growth.id} season={season} />
    <rect x="55" y="-15" width="85" height="58" rx="6.5" fill={wood} stroke="#3d2931" strokeWidth="1.4" />
    <g clipPath={url('glass')} data-window="">
      <rect x="57" y="-13" width="81" height="54" fill={url('sky')} />
      {season && !covered && !night && <rect x="57" y="-13" width="81" height="54" fill={tints[season]} opacity=".15" />}
      {!covered && !night && <g transform={`translate(${orbX} ${orbY})`}>
        <circle r="13" fill="#fff5a6" opacity=".16" />
        <circle data-sun="" r="6.6" fill="#fff7cf" />
      </g>}
      {!covered && (night ? <g fill="#fff2cc">
        <path className={s.stars} d="M76-6l.9 3 3 .9-3 1-.9 3-1-3-3-1 3-.9ZM130 6l.7 2.2 2.4.8-2.4.7-.7 2.4-.8-2.4-2.2-.7 2.2-.8Z" />
        <circle cx="86" cy="-6" r="1.1" /><circle cx="102" cy="7" r="1" /><circle cx="67" cy="11" r=".9" />
        <circle cx="115" cy="-9" r=".7" /><circle cx="132" cy="-4" r=".85" />
      </g> : <g className={s.clouds} fill="#fff6e9" opacity=".78">
        <path d="M56 4Q57-2 64 0C65-8 76-6 76 0Q84-2 84 4Z" />
        <path d="M117 0Q118-4 123-3Q127-12 133-3Q139-4 141 0Z" />
      </g>)}
      {!covered && night && moon && <g data-moon={moon.phase} transform={`translate(${orbX} ${orbY})`}>
        <circle r="13" fill="#bfdcff" opacity={moon.lit * .2} />
        <DeskMoon lit={moon.lit} waning={moon.degrees > 180} shadow={sky} />
      </g>}
      <Skyline night={night} hills={hills} city={city} />
      <WindowWeather sky={weather} night={night}>
        {season && <WindowSeason season={season} night={night} calm={!covered} />}
      </WindowWeather>
      <path d="M60-12 92-12 72 40H60ZM99-12h5L84 40h-5Z" fill="#fff" opacity=".08" />
    </g>
    <path d="M94-12V40" stroke={wood} strokeWidth="3.2" />
    <path d="M55 43H140" stroke="#37242a" strokeWidth="5" />
    <path d="M54 42H141" stroke={wood} strokeWidth="4" />
    <path d="M56 41H140M96-11V39" stroke="#ffe2bb" opacity=".43" />
    <path d="M-12 57H140L145 66H-17Z" fill={wood} />
    <path d="M-17 65H145Q145 72 138 72H-10Q-17 72-17 65" fill="#5e3f34" />
    <path d="M-15 66H143" stroke={wood} strokeWidth="2.4" />
    <path d="M-10 60H28m88 3h15m4-3h-8" stroke="#261d23" opacity=".3" />
    {!night && !covered && <path d={`M58 40H137L${orbX * 1.25 - 16} 65H${orbX * 1.5 - 164}Z`} fill={url('light')} />}
    {!night && weather === 'clear' && <Sunlight x={orbX} />}
    <ellipse cx="58" cy="64" rx="53" ry="2.6" fill="#29182b" opacity=".32" />
    <DeskDecor calendar={calendar} />
  </g>
}
