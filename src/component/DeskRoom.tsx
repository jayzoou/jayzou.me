import { useId } from 'react'
import type { DeskEnvironment, Period } from '../lib/deskEnvironment'
import type { Sky } from '../../shared/deskWeather'
import DeskDecor from './DeskDecor'
import WindowSeason from './WindowSeason'
import s from './DeskRoom.module.css'
import DeskMoon from './DeskMoon'
import HangingPlant from './HangingPlant'
import WindowWeather, { Sunlight } from './WindowWeather'

export interface RoomProps {
  light: DeskEnvironment
  sky?: Sky
}

const colors: Record<Period, [string, string]> = {
  dawn: ['#807da6', '#ebba98'], morning: ['#507e9e', '#a5c1c6'], noon: ['#4885b0', '#badbd5'],
  afternoon: ['#6689ac', '#c7b5a6'], sunset: ['#78698a', '#dea17b'], evening: ['#3e486b', '#826483'],
  late: ['#233353', '#596882'], midnight: ['#151f39', '#434d68'],
}

export default function DeskRoom({ light, sky, enclosed = false }: RoomProps & { enclosed?: boolean }) {
  const id = useId()
  const url = (part: string) => 'url(#' + id + part + ')'
  const { night, moon, season, growth, orbX, orbY, period, calendar } = light
  const covered = sky && sky !== 'clear' && sky !== 'clouds'
  const [top, horizon] = night && (period === 'dawn' || period === 'sunset') ? colors.evening
    : !night && covered ? ['#596e82', '#8b9caa'] : colors[period]
  const frame = night ? '#465266' : '#526372'
  return <g className={s.room} data-room={period} data-weather={sky} data-season={season} data-day={calendar.kind}
    data-festivals={calendar.festivals.join(' ') || undefined} data-special={calendar.special}>
    <defs>
      <linearGradient id={id + 'sky'} x2="0" y2="1">
        <stop stopColor={top} /><stop offset="1" stopColor={horizon} />
      </linearGradient>
      <linearGradient id={id + 'wall'} x1="0" x2="1" y1="1" y2=".3">
        <stop stopColor={night ? '#1f2734' : '#293137'} /><stop offset="1" stopColor={night ? '#343c52' : '#3c4c53'} />
      </linearGradient>
      <radialGradient id={id + 'light'}>
        <stop stopColor={night ? '#788bd5' : '#97cad6'} stopOpacity=".23" />
        <stop offset="1" stopColor={night ? '#788bd5' : '#97cad6'} stopOpacity="0" />
      </radialGradient>
      <clipPath id={id + 'glass'}><rect x="58" y="-12" width="79" height="52" rx="5" /></clipPath>
    </defs>
    {enclosed && <g>
      <rect x="-24" y="-9" width="164" height="79" rx="9" fill={url('wall')} />
      <path d="M-24 43H140V60H-24Z" fill="#14212c" opacity=".32" />
      <path d="M-24 43H140M-12 46V57M1 46V57M120 46V57M132 46V57" stroke="#77909d" strokeOpacity=".22" />
    </g>}
    <ellipse cx="95" cy="29" rx="53" ry="40" fill={url('light')} />
    <g opacity={enclosed ? .83 : .72} transform={enclosed ? 'translate(-5 8) scale(.83)' : 'translate(-4 7) scale(.62)'}>
      {!enclosed && <path d="M-10-20H0" stroke="#98826a" strokeWidth="2" />}
      <HangingPlant growth={growth.id} season={season} />
    </g>
    <g transform={enclosed ? 'translate(18 8) scale(.82)' : 'translate(39 11) scale(.66)'} opacity={enclosed ? .93 : .86}>
      <rect x="54" y="-16" width="87" height="60" rx="8" fill={frame} stroke="#1b252e" strokeWidth="2" />
      <g clipPath={url('glass')} data-window="">
        <rect x="57" y="-13" width="81" height="54" fill={url('sky')} />
        {!covered && <g transform={`translate(${orbX} ${orbY})`}>
          {night && moon ? <g data-moon={moon.phase}>
            <circle r="14" fill="#c1d4e8" opacity={moon.lit * .14} />
            <DeskMoon lit={moon.lit} waning={moon.degrees > 180} shadow={top} />
          </g> : <g>
            <circle r="13" fill="#fce8b0" opacity=".2" />
            <circle data-sun="" r="6.5" fill="#ffeec6" />
          </g>}
        </g>}
        {!covered && (night ? <path className={s.stars} d="M66-1h.1m14-5h.1m6 11h.1m12-11h.1m34 6h.1" stroke="#f8ecd1" strokeWidth="2" />
          : <path className={s.clouds} d="M60 6q3-7 9-5 6-13 15-1 8-2 10 6Z" fill="#e8f3ef" opacity=".62" />)}
        <path d="M56 26 74 12 89 20 103 13 124 24 140 15V43H56" fill={night ? '#3c4964' : '#7895a6'} />
        <path d="M55 24H72V17H79V28H85L89 10 93 28H102V21H110V30H116V24H125V18H133V25H140V44H55" fill={night ? '#242d42' : '#466177'} />
        <path d="M74 21h2m11 7h2m15-4h2m12 4h3m6-7h3" stroke={night ? '#ffd392' : '#96bdc5'} strokeWidth="1.7" />
        <WindowWeather sky={sky} night={night}>
          {season && <WindowSeason season={season} night={night} calm={!covered} />}
        </WindowWeather>
        <path d="M54-14H86L59 40H55M94-14h6L73 41h-6" fill="#efffff" opacity=".08" />
      </g>
      <path d="M96-12V40" stroke={frame} strokeWidth="3.5" />
      {enclosed && <path d="M58 9H137" stroke={frame} strokeWidth="2.6" />}
      <path d="M53 43H142" stroke={frame} strokeWidth="5" />
      <path d="M54 41H141" stroke="#92aab5" strokeWidth="1.4" />
    </g>
    {enclosed ? <g>
      <path d="M-21 58H137L140 65H-24Z" fill="#765747" />
      <path d="M-24 64H140Q139 71 130 71H-14Q-23 71-24 64" fill="#503f39" />
      <path d="M-22 64H138M-16 61H12M116 61H131" stroke="#a58065" strokeWidth="1.2" />
    </g> : <g>
      <path d="M-15 66H135" stroke="#87634f" strokeWidth="3.4" />
      <path d="M-13 65H133" stroke="#ab8565" />
    </g>}
    {!night && sky === 'clear' && <g transform="translate(41 1) scale(.66 1)" opacity=".56"><Sunlight x={orbX} /></g>}
    <ellipse cx="59" cy="64" rx="51" ry="2" fill="#17161a" opacity=".36" />
    <DeskDecor calendar={calendar} />
  </g>
}
