import type { YardAction } from '../lib/deskYard'
import s from './CatYardPlay.module.css'

// SVG hit area follows the ball even halfway through a roll. The adjacent
// native button exposes the same action to keyboards without nesting buttons.
export function BallKey({ kick }: { kick: () => void }) {
  return <span className={s.key}><button type="button" onClick={kick}>拨小球陪阿橘玩</button></span>
}

export function YardToys({ action }: { action?: YardAction }) {
  return <>
    <g data-yard-ball="" className={s.ball}>
      <ellipse cx="69" cy="64" rx="8" ry="1.7" opacity=".35" fill="#263424" />
      <g transform="translate(69 57)">
        <g className={s.spin}>
          <circle r="7.2" fill="#fa655b" stroke="#bd4138" strokeWidth=".75" />
          <path d="M-6.6-2.9Q1 .4 6.6-2.9L7.1 .8Q0 4.5-7.1 .8Z" fill="#fff1c7" />
        </g>
        <path d="M-4-4Q-3-5-1-5.3" stroke="#ffd8ae" strokeWidth="1.3" />
        <circle className={s.ring} r="9" stroke="#fff6b6" strokeWidth="1.6" />
        <circle data-yard-hit="" r="13" fill="transparent" className={s.hit} />
      </g>
    </g>
    {action === 'leaf' && <g data-yard-leaf="" className={s.leaf}>
      <path d="M-7 2Q-5-7 8-3Q6 8-7 2Z" fill="#fa7641" stroke="#ac4529" strokeWidth=".75" />
      <path d="M-10 4L5-2M-3 1V-2M1 0L4 2" stroke="#ffdf85" strokeWidth=".85" />
    </g>}
    {action === 'catch' && <g data-yard-butterfly="" className={s.butterfly}>
      <g className={s.wings}>
        {[1, -1].map(side => <g key={side} transform={`scale(${side} 1)`}>
          <path d="M0 0Q-2-6-6-4C-8-3-5 1-3 1Q-6 4-3 4Q-1 4 0 0Z" fill="#f9d14e" stroke="#ad6427" strokeWidth=".6" />
          <path d="M-5-2L-3-.9" stroke="#fff3b3" strokeWidth="1.4" />
        </g>)}
      </g>
      <path d="M0-2V2" stroke="#693f28" strokeWidth="1.6" />
    </g>}
  </>
}

// On the back, the far hind leg is behind the belly, the near one kicks
// towards the viewer. Keep the head and tail from the seated rig.
export function Belly() {
  return <g className={s.belly} data-belly="">
    <g className={s.farKick}>
      <path d="M5 49Q-3 45-5 35" stroke="#dc8a24" strokeWidth="10" />
      <ellipse cx="-5" cy="34" rx="5.5" ry="4.6" fill="#ffda9b" />
    </g>
    <path d="M-2 51Q-2 37 16 36Q42 34 49 53L46 63Q29 68 9 64Q-2 62-2 51Z" fill="#f5a623" />
    <path d="M4 54Q1 40 17 38Q32 37 41 51Q32 61 17 61Q8 60 4 54Z" fill="#ffe0b2" />
    <path d="M12 64l3-5 2 6m4 0 4-5 1 5" fill="#cd7824" />
    <g className={s.nearKick}>
      <path d="M12 55Q-2 58-10 47" stroke="#ffb339" strokeWidth="12" />
      <ellipse cx="-10" cy="46" rx="6" ry="5.6" fill="#ffe0b2" />
      <ellipse cx="-10" cy="47" rx="2.6" ry="2" fill="#ed927d" />
      <path d="M-13 44h.1m2.3-1h.1m2.5.3h.1" stroke="#ed927d" strokeWidth="1.7" />
    </g>
  </g>
}
