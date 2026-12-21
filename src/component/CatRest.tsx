import s from './CatRest.module.css'

// The paw slides on the desk independently of the lengthening foreleg.
function Foreleg({ near }: { near: boolean }) {
  return <g transform={near ? 'translate(21 60)' : 'translate(36 59)'}>
    <g className={near ? s.near : s.far} data-foreleg={near ? 'near' : 'far'} data-joint="">
      <g className={s.leg} data-joint="">
        <path d="M1-6Q5-4 13-3V3Q4 5 0 2Q-3-4 1-6Z" fill={near ? '#ffb339' : '#e99b35'} />
      </g>
      <g className={s.foot} data-joint="">
        <g transform="translate(13 0)" data-paw={near ? 'near' : 'far'}>
          <ellipse rx="6.8" ry="4.1" fill="#ffdbac" stroke="#ce8231" strokeWidth=".75" />
          <path d="M.8 3.8q0-1 .5-2m2.2 1.5q0-1 .6-1.9" stroke="#d79556" strokeWidth=".9" />
        </g>
      </g>
    </g>
  </g>
}

export function Body() {
  return <>
    <ellipse data-shadow="" cx="31" cy="63.5" rx="29" ry="2.3" fill="#281711" opacity=".25" />
    <g className={s.tail} data-tail="" data-joint="">
      <path d="M15 52C6.5 57.5-.25 56.5-4.125 53" stroke="#f5a623" strokeWidth="8" />
      <g className={s.tip} data-tail-tip="" data-joint="">
        <path d="M-4.125 53C-8 49.5-9 43.5-6 39" stroke="#f5a623" strokeWidth="8" />
        <path d="M-10 46l5 1" stroke="#c87928" strokeWidth="2.5" />
        <circle cx="-6" cy="39" r="4" fill="#ffdaa3" />
      </g>
      <path d="M-3 54l2-5" stroke="#c87928" strokeWidth="2.5" />
    </g>
    <g className={s.back} data-back="" data-joint="">
      <path d="M9 63Q3 56 7 43C12 26 27 26 38 39Q44 45 54 48L54 62Q37 65 9 63Z" fill="#f5a623" />
      <path d="M11 36q4-1 8 4l-2-9 5-1q0 6 4 8l1-7q4 1 6 4l-3 8-13 1Z" fill="#d98527" />
      <path d="M8 43q8-3 10 4l-10 2Z" fill="#d98527" />
      <path d="M10 60q-4-10 5-14 12-4 16 12" fill="#ffb739" />
      <path d="M8 60q9-3 15 1l1 3H10Z" fill="#ffdbac" />
      <path d="M23 57Q28 44 43 46L56 62H27Z" fill="#ffe0b2" />
    </g>
  </>
}

export function Paws({ stretching, tucked }: { stretching: boolean; tucked: boolean }) {
  return <g data-paws="" data-stretch-paws={stretching || undefined} className={s.paws} data-joint="">
    <Foreleg near={false} />
    <Foreleg near />
    {tucked && <g className={s.bib}>
      <path d="M23 58Q24 54 35 55Q45 54 49 59Q49 64 36 64Q23 64 23 58" fill="#ffcb8a" />
      <path d="M26 56Q34 59 45 56Q46 61 38 62L35 61L31 62Q26 60 26 56" fill="#ffe0b2" />
      <path d="M27 56Q35 59 44 56" stroke="#eaaa66" strokeWidth=".8" />
    </g>}
  </g>
}

export function Yarn() {
  return <g className={s.yarn} data-yarn="">
    <path className={s.thread} d="M53 64Q59 61 64 63T74 62L80 60" stroke="#e46d78" strokeWidth="1.6" />
    <g className={s.ball} data-ball="">
      <circle cx="80" cy="52" r="12.5" fill="#ef7686" stroke="#b94b66" />
      <g className={s.twist}>
        <path d="M69 47q13-3 20 12M68 51q11-3 18 11m-17-7q8-2 13 8M78 40q10 2 14 12" stroke="#b94b66" strokeWidth="1.5" />
        <path d="M72 44q13 0 18 12M70 58q4-13 16-16M72 61q5-13 17-16M77 63q4-10 14-14" stroke="#ffb6aa" strokeWidth="1.6" />
      </g>
    </g>
  </g>
}

export function Nap() {
  return <g className={s.nap}>
    <g className={s.mat}>
      <path d="M4 63Q0 56 16 56H89Q102 56 101 62Q100 65 90 65H10Z" fill="#397578" />
      <path d="M7 62H98" stroke="#9ed6c2" strokeWidth="1.2" strokeDasharray="3 3" />
    </g>
    <g className={s.coil} data-curled="">
      <path d="M18 56Q17 35 52 32C72 22 91 32 94 47Q98 60 79 60H25Z" fill="#f6a928" />
      <path d="M55 32Q58 32 59 32Q65 36 64 43Q61 39 55 32M67 30L73 30Q78 35 75 42Q73 36 67 30M80 32L86 36L86 43Z" fill="#cc7625" />
      <path d="M90 46Q95 60 57 55" stroke="#ffbd50" strokeWidth="10" />
      <path d="M72 53v6m9-7 2 6m4-9 4 3" stroke="#d7892d" strokeWidth="2.5" />
      <ellipse className={s.sleepTip} cx="58" cy="55" rx="7" ry="5" fill="#ffd598" />
    </g>
    <g stroke="#92c5df" strokeWidth="1.9">
      <path className={s.smallZ} d="M65 20h5l-5 5h5" />
      <path className={s.largeZ} d="M74 11h7l-7 8h7" />
    </g>
  </g>
}
