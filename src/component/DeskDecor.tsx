import type { DeskCalendar } from '../lib/deskCalendar'
import s from './DeskDecor.module.css'

function Star({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return <path transform={`translate(${x} ${y}) scale(${size})`}
    d="M0-5L1.5-1.7 5-1.4 2.4 1 3 4.5 0 2.8-3 4.5-2.4 1-5-1.4-1.5-1.7Z" fill="#ffdb6e" />
}

function Garland({ red = false }: { red?: boolean }) {
  const colors = red ? ['#e0443d', '#ffbf51'] : ['#ff8e80', '#ffd682', '#73cdc2', '#b99ae9']
  return <g>
    <path d="M6-19Q31-8 56-19" stroke="#efce92" />
    {[12, 21, 30, 39, 48].map((x, i) =>
      <path key={x} transform={`translate(${x} ${-13.5 - (i - 2) ** 2 * .8}) rotate(${(2 - i) * 8})`}
        d="M-4 0H4L0 8Z" fill={colors[i % colors.length]} />)}
  </g>
}

function Fireworks() {
  return <>
    {[[19, -7, 1], [42, -10, .72]].map(([x, y, scale]) =>
      <g key={x} transform={`translate(${x} ${y}) scale(${scale})`}>
        <g className={s.burst} strokeWidth="1.8">
          <path d="M0-11v5m0 12v5M-11 0h5M6 0h5" stroke="#ffe485" />
          <path d="M-8-8l4 4m8 8 4 4M-8 8l4-4m8-8 4-4" stroke="#ff9580" />
          <circle r="2" fill="#fff2bc" />
        </g>
      </g>)}
  </>
}

function CalendarTile({ work = false }: { work?: boolean }) {
  return <g data-calendar={work ? 'work' : 'new-year'}>
    <rect x="-10" y="-8" width="20" height="18" rx="3" fill="#ffedc8" stroke="#703f32" />
    <path d="M-10-3V-6Q-10-9-7-9H7Q10-9 10-6V-3Z" fill={work ? '#6b99b9' : '#e94e45'} />
    <path d="M-5-11v5m10-5v5" stroke="#fff9df" strokeWidth="2" />
    {work ? <>
      <path d="M-5 2l3 4L5 0" stroke="#3c7991" strokeWidth="2.6" />
      <path d="M6 8l8-11" stroke="#f7ad43" strokeWidth="3.7" />
      <path d="M5 10l1-3 2 1Z" fill="#563c34" />
    </> : <path d="M-3 1L1-1V7M-2 7H4" stroke="#ce3d32" strokeWidth="2.6" />}
  </g>
}

function Lantern({ x, y }: { x: number; y: number }) {
  return <g transform={`translate(${x} -20)`}>
    <g className={s.sway}>
      <path d={`M0 0V${y}`} stroke="#ffce59" />
      <g transform={`translate(0 ${y})`}>
        <circle r="11" fill="#ff8b41" opacity=".12" />
        <ellipse rx="9" ry="7.5" fill="#d93935" stroke="#ff9b45" />
        <ellipse rx="4.8" ry="7.4" fill="#fa5741" stroke="#ffbb64" strokeWidth=".7" />
        <path d="M-4-7H4M-4 7H4M0 8v4" stroke="#ffd572" strokeWidth="2" />
        <path d="M-1 11l-1 4m2-4v5m1-5 1 4" stroke="#ef5445" strokeWidth="1.6" />
      </g>
    </g>
  </g>
}

function Envelope() {
  return <g data-envelope="" transform="rotate(11)">
    <rect x="-7" y="-10" width="14" height="19" rx="2" fill="#d73430" stroke="#ffb34a" />
    <path d="M-7-7Q0 0 7-7" stroke="#ffdc73" strokeWidth="1.3" />
    <circle cy="-2" r="2.5" fill="#ffe080" />
    <path d="M-3 5h6" stroke="#ffb144" strokeWidth="1.6" />
  </g>
}

function Willow() {
  return <g className={s.willow}>
    <path d="M5-16Q29-10 51-20M14-14q4 10-3 19m17-19q0 10-5 14m18-17q3 8-1 11" stroke="#9fc880" strokeWidth="1.4" />
    <path d="M15-8q-6-5-7 2 4 2 7-2m0 5q7-3 5 3-4 0-5-3M12 2q-6-3-6 4 5 0 6-4M27-9q-7-4-7 2 5 2 7-2m-1 6q8-4 7 3-4 2-7-3M42-12q7-4 8 2-5 2-8-2m-1 3q-6-3-7 4 5 1 7-4" fill="#afcf8e" />
  </g>
}

function RiceDumpling() {
  return <g>
    <path d="M-12 6Q-13 12 0 12T12 6Z" fill="#db9b58" />
    <path d="M-10 3L-3-9Q0-14 4-8L10 3Q14 9 0 9T-10 3" fill="#9ac66a" stroke="#366947" />
    <path d="M-8-1Q0 1 8 7Q0 11-9 7ZM7-1L-1 8Q13 9 10 4Z" fill="#4f9363" />
    <path d="M-7 7L8 0M-9 1L6 8" stroke="#f5df91" strokeWidth="1.5" />
    <path d="M-3-2v1m6-1v1" stroke="#2c453d" strokeWidth="1.6" />
  </g>
}

function DragonBoat() {
  return <g transform="translate(14 -10) scale(.68)">
    <path d="M-20-1Q-9 6 18-2L12 6H-12Z" fill="#d95a37" stroke="#ffe083" strokeWidth="1.2" />
    <path d="M-13 6Q-12-3-19-2L-24-5-21-9-13-7-10-11-8-5-12 0" fill="#efad3f" />
    <circle cx="-17" cy="-6" r="1.4" fill="#583621" />
    <path d="M-4-4l-5 10M4-4-1 6m13-10L7 6" stroke="#ffe9a7" strokeWidth="1.8" />
    <path d="M-21 9q5-3 10 0t10 0 10 0 10 0" stroke="#73c6ca" strokeWidth="1.8" />
  </g>
}

function MoonRabbit() {
  return <g transform="translate(14 -8) scale(.74)">
    <circle r="12" fill="#ffdc8b" opacity=".18" /><circle r="9.5" fill="#ffe393" />
    <path d="M-17 6h13m-7-3h11" stroke="#fff0c9" strokeWidth="2" />
    <path d="M9 1Q2-9 6-10Q9-11 12-1Q12-11 16-10Q20-8 15 1Q22 11 11 11Q1 10 9 1" fill="#fff9ec" />
    <circle cx="9" cy="4" r="1.1" fill="#603d44" /><circle cx="17" cy="9" r="2.7" fill="#fff9ec" />
    <Star x={-15} y={-6} size={.58} />
  </g>
}

function Mooncake() {
  return <g>
    <ellipse cy="7" rx="13" ry="3.8" fill="#f7e6bd" />
    <path d="M-10-1V5Q-10 10 0 9T10 5V-1" fill="#b66931" />
    <path d="M-8 0v5m4-4v6m4-6v6m4-6v6m4-7v5" stroke="#f6ac54" strokeWidth="1.4" />
    <ellipse cy="-2" rx="10.6" ry="6" fill="#f5b354" stroke="#ffda87" />
    <path d="M0-5Q4-7 4-4Q11-2 4 0Q4 3 0 1Q-4 3-4 0Q-11-2-4-4Q-4-7 0-5Z" stroke="#c47739" strokeWidth="1.4" />
  </g>
}

function Tree() {
  return <g data-tree="">
    <path d="M-6 4H6L4 11H-4Z" fill="#c07147" />
    <path d="M0-21L-9-10H-6L-12-2H-8L-14 6Q0 10 14 6L8-2H12L6-10H9Z" fill="#388565" stroke="#79b68c" strokeWidth="1.1" />
    <path d="M-7-9Q1-6 7-10M-10-2Q0 2 10-3" stroke="#ffdc92" strokeWidth="1.3" />
    <Star x={0} y={-20} />
    <g className={s.lights} fill="#ff7060">
      <circle cx="-4" cy="-6" r="2" /><circle cx="3" cy="-13" r="1.6" /><circle cx="6" cy="3" r="2.2" />
      <circle cx="-6" cy="4" r="2" fill="#ffe775" /><circle cx="4" cy="-4" r="1.7" fill="#ffe775" />
    </g>
  </g>
}

function Cake({ years }: { years: number }) {
  return <g data-cake={years || 'birthday'}>
    <ellipse cy="9" rx="14" ry="2.5" fill="#d2e7ec" />
    <rect x="-11" y="-3" width="22" height="12" rx="2" fill={years ? '#ad85d5' : '#f18491'} />
    <path d="M-10 5H10" stroke="#ffdfaa" strokeWidth="2" />
    <path d="M-11-3Q-11-6 0-6T11-3V0Q8 4 6 0Q4-2 2 1Q0 5-3 1Q-4-2-7 1Q-11 4-11 0Z" fill="#fff7db" />
    <circle cx="-7" cy="-5" r="2.4" fill="#e24b54" /><circle cx="7" cy="-5" r="2.4" fill="#e24b54" />
    {years ? <text y="-5" textAnchor="middle" fill="#ffe28d" fontSize="13" fontWeight="800">{years}</text> :
      <path d="M0-5v-8" stroke="#a3ebdf" strokeWidth="3" />}
    <g transform={years ? 'translate(0 -18)' : 'translate(0 -14)'}>
      <path className={s.flame} d="M0 0Q-5-1 0-7Q5-1 0 0" fill="#ffcd55" />
    </g>
  </g>
}

function Balloons({ single }: { single: boolean }) {
  return <g className={s.balloons} data-balloons="">
    {['#71cfc5', '#f28b92'].map((color, i) => (!single || i === 1) &&
      <g key={color} transform={i ? 'translate(129 6)' : 'translate(116 13)'}>
        <path d={i ? 'M0 8Q-1 17-9 24' : 'M0 8Q5 13 4 17'} stroke="#ffdfb4" />
        <ellipse rx="7.4" ry="9.1" fill={color} />
        <path d="M-4-2q0-3 2-3" stroke="#fff" strokeWidth="1.6" opacity=".75" />
        <path d="M0 8l-2 3h4Z" fill={color} />
      </g>)}
  </g>
}

function Toolbox() {
  return <g>
    <path d="M-5 1V-6H5V1" stroke="#d9c8b7" strokeWidth="2.8" />
    <path d="M-4 2l-4-12M-12-8l9-3" stroke="#efb266" strokeWidth="3" />
    <path d="M6 3l3-13m-3-1q0 6 6 1" stroke="#b9d6dd" strokeWidth="2.6" />
    <rect x="-11" y="0" width="22" height="11" rx="2" fill="#c44335" />
    <path d="M-11 3H11" stroke="#ff7956" strokeWidth="3" />
    <path d="M0 2v4" stroke="#ffdd87" strokeWidth="3" />
  </g>
}

function Gate() {
  return <g>
    <path d="M-11 10V3H11V10M-8 2V-6H8V2" fill="#cf4435" />
    <path d="M-11-5Q-7-4-5-8H5Q7-4 11-5ZM-14 2Q-8 2-7-1H7Q9 2 14 2Z" fill="#ffba49" stroke="#ffdb84" />
    <path d="M0 10v-3m-6 3V8m12 2V8" stroke="#742d2f" strokeWidth="2.6" />
    <Star x={0} y={-12} size={.85} />
  </g>
}

export default function DeskDecor({ calendar }: { calendar: DeskCalendar }) {
  const { festivals, special, years, kind } = calendar
  const spring = festivals.includes('spring')
  const moon = festivals.includes('moon')
  const national = festivals.includes('national')
  const party = special === 'blog' || special === 'birthday'
  const christmas = special === 'christmas'
  const newYear = festivals.includes('newYear')
  const labour = festivals.includes('labour')
  const dragon = festivals.includes('dragon')
  const qingming = festivals.includes('qingming')
  if (!festivals.length && !special && kind !== 'makeup') {
    if (kind !== 'weekend') return null
    return <g data-occasion="weekend" transform="translate(122 60) rotate(12)">
      <ellipse rx="7" ry="5" fill="#82b5a9" />
      <path d="M-6 3q-8 2-10-4" stroke="#82b5a9" strokeWidth="1.6" />
      <circle cx="-4" cy="-4" r="3.5" fill="#a2d8c9" />
      <circle cx="4" cy="-1" r="1" fill="#233443" />
    </g>
  }
  return <g data-occasion={special ?? festivals[0] ?? kind}>
    <g transform="translate(7 9) scale(.66)" opacity=".88">
      {kind === 'makeup' && <g transform="translate(0 2) scale(.92)"><CalendarTile work /></g>}
      {newYear && <Fireworks />}
      {spring && <Lantern x={5} y={12} />}
      {spring && !party && <Lantern x={88} y={10} />}
      {qingming && <Willow />}
      {labour && <><Garland red /><Star x={31} y={-3} /></>}
      {dragon && <DragonBoat />}
      {national && (moon ? <g transform="translate(88 0)"><Garland red /></g> : <Garland red />)}
      {moon && <MoonRabbit />}
      {party && <g transform="translate(59 3)"><Balloons single={spring} /></g>}
      {special === 'blog' && <>
        <Garland />
        <path className={s.ribbon} d="M80-12q5 2 1 6t1 6m21-8q6 2 2 6t1 7" stroke="#ffcb78" strokeWidth="2" />
        <path d="M73 2l3 2m15-10-2 4m23-11 2 4" stroke="#ff9398" strokeWidth="2.4" />
      </>}
    </g>
    <g transform="translate(124 56) scale(.81)">
      <ellipse rx="14" ry="2.1" cy="10" fill="#331523" opacity=".32" />
      {kind === 'makeup' && <g>
        <path d="M-1 4L-6-10" stroke="#ffd17f" strokeWidth="3" />
        <path d="M2 3L5-12" stroke="#f48b72" strokeWidth="3" />
        <path d="M-7-3H7L5 10H-5Z" fill="#6796b4" />
        <path d="M-7-3H7M-5 6H5" stroke="#b2dae2" strokeWidth="1.8" />
      </g>}
      {newYear && <CalendarTile />}
      {spring && !party && <Envelope />}
      {qingming && <>
        <ellipse cy="8" rx="13" ry="3.6" fill="#f7e6bd" />
        <circle cx="-5" cy="3" r="6" fill="#608f62" /><circle cx="5" cy="3" r="6" fill="#80ad68" />
        <circle cy="-3" r="6" fill="#9cc67d" />
        <path d="M-3-4l2-2m4 8 2-2" stroke="#d3e6a5" strokeWidth="1.8" />
      </>}
      {labour && <Toolbox />}
      {dragon && <RiceDumpling />}
      {moon && <Mooncake />}
      {national && !moon && <Gate />}
      {christmas && <Tree />}
      {party && <Cake years={years} />}
      {spring && party && <g transform="translate(11 2) scale(.68)"><Envelope /></g>}
    </g>
  </g>
}
