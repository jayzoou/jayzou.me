import { useId } from 'react'
import s from './DeskCat.module.css'

export function Laptop({ working }: { working: boolean }) {
  return <>
    <path d="M53 62l5-23q.5-2 3-2h31q2 0 1.5 2L90 62Z" fill="#585b5d" stroke="#969794" strokeWidth="1.3" />
    <path d="M71 47l-4 3 3 3m8-6 3 3-4 3m-2-7-3 8" stroke={working ? "var(--color-success)" : "#ffe0b2"} strokeWidth="1.6" />
  </>
}

export function DeskLamp() {
  const id = useId()
  return <g data-lamp="">
    <defs>
      <radialGradient id={id}>
        <stop stopColor="#ffdc70" stopOpacity=".66" />
        <stop offset=".46" stopColor="#ffba49" stopOpacity=".28" />
        <stop offset="1" stopColor="#ffab39" stopOpacity="0" />
      </radialGradient>
      <linearGradient id={id + '-beam'} x1="85%" y1="0%" x2="25%" y2="100%">
        <stop stopColor="#fff2a4" stopOpacity=".72" />
        <stop offset="1" stopColor="#ffc35c" stopOpacity="0" />
      </linearGradient>
    </defs>
    <ellipse cx="83" cy="27" rx="37" ry="32" fill={`url(#${id})`} />
    <path d="M77 20 98 29 94 61 36 48Z" fill={`url(#${id}-beam)`} />
    <path d="M104 61 111 31 95 12" stroke="#b3723e" strokeWidth="4.2" />
    <path d="M103 60 110 31 95 13" stroke="#ffd07b" strokeWidth="1.8" />
    <circle cx="110.5" cy="31" r="3.5" fill="#ffca6b" stroke="#a36037" strokeWidth="1.2" />
    <path d="M96 64Q96 59 104 59Q112 59 112 64Z" fill="#eb993e" />
    <path d="M98 62q4-3 10-1" stroke="#ffe295" strokeWidth="1.6" />
    <g transform="rotate(27 89 21)">
      <rect x="85" y="7" width="8" height="8" rx="2.5" fill="#b67644" />
      <path d="M77 25C77 7 101 7 101 25Z" fill="#ffb637" stroke="#d88830" strokeWidth="1.2" />
      <path d="M80 21q1-5 6-7" stroke="#ffe69b" strokeWidth="2.2" />
      <ellipse cx="89" cy="25" rx="12" ry="2.6" fill="#ffe580" />
      <circle cx="89" cy="25" r="4.6" fill="#fff9ca" />
    </g>
  </g>
}

export function Scarf() {
  return <g data-scarf="">
    <path d="M16 53Q18 57 12 61L19 64Q24 61 23 54Z" fill="#b7353d" />
    <path d="M15 59l6 3M12 62l-1 1m4 0-1 2m4-1-1 2" stroke="#ffdb9a" strokeWidth="1.4" />
    <path d="M12 47Q31 57 52 47Q55 50 51 54Q33 63 14 54Q10 52 12 47Z" fill="#df4841" stroke="#ad3039" strokeWidth=".8" />
    <path d="M13 49Q32 59 52 49" stroke="#ffb979" strokeWidth="1.4" />
    <path d="M18 51l-1 3m4-2-1 3m22-2 1 3m2-4 1 3" stroke="#ffe3b2" strokeWidth="1.6" />
  </g>
}

export function Headphones() {
  return <g data-headphones="">
    <path d="M5 31C5 -5 59 -5 59 31" stroke="#343941" strokeWidth="5.4" />
    <path d="M5 29C5 -5 59 -5 59 29" stroke="#99afc5" strokeWidth="3.2" />
    <path d="M19 7Q32 1 45 7" stroke="#d9e6ee" strokeWidth="1.6" />
    {[false, true].map(right => <g key={String(right)} transform={right ? 'translate(64 0) scale(-1 1)' : undefined}>
      <rect x="4" y="23" width="8" height="17" rx="3.5" fill="#313947" />
      <rect x=".5" y="24.5" width="7.5" height="14" rx="3.5" fill="#84abc6" stroke="#bce1f3" strokeWidth="1" />
      <path d="M4 28v6" stroke="#324f69" strokeWidth="2.5" />
      <path className={s.led} d="M4 28v6" stroke="#9cffee" strokeWidth="1.6" />
    </g>)}
  </g>
}

export function RecordPlayer() {
  return <>
    <rect x="67" y="54" width="42" height="11" rx="3" fill="#bb7050" />
    <path d="M67 56l6-12h31l5 12Z" fill="#ffc185" />
    <ellipse cx="86" cy="51" rx="14" ry="5" fill="#383943" stroke="#62545b" strokeWidth="1.4" />
    <ellipse cx="86" cy="51" rx="5" ry="2.1" fill="#ff786b" />
    <g transform="translate(86 51) scale(1 .37)">
      <g className={s.vinyl} data-vinyl="">
        <path d="M-10 1a10 10 0 0 1 5-10m15 10a10 10 0 0 1-5 8" stroke="#a1a5b4" strokeWidth="1.8" />
        <path d="M-2-2h1" stroke="#ffe7ad" strokeWidth="2" />
      </g>
    </g>
    <path d="M102 46v6l-6 2" stroke="#564a4a" strokeWidth="2.6" />
    <path d="M70 57h36" stroke="#ffda9e" strokeWidth="1.6" />
    <circle cx="102" cy="61" r="1.7" fill="#fff1c8" />
    <path d="M73 61h11" stroke="#804d45" strokeWidth="1.6" />
    <g transform="translate(73 61)" stroke="#acffe9" strokeWidth="1.5" className={s.equalizer}>
      <path d="M0-2v4" /><path d="M3-3v6" /><path d="M6-2v4" /><path d="M9-1v2" />
    </g>
  </>
}

export function Notebook() {
  return <g data-notebook="">
    <path d="M36 62 50 48H87L94 64Q94 66 91 66H38Q35 66 36 62Z" fill="#39928a" />
    <path d="M37 62 50 48H86L92 63H38Z" fill="#e9b978" stroke="#e9b978" strokeWidth="1.8" />
    <path d="M38 61 50 47H85L91 61Z" fill="#fff0cf" stroke="#fff0cf" strokeWidth="1.8" />
    <path d="M53 49 46 60M59 50H79M57 54H83M55 58H85" stroke="#d7c2a3" strokeWidth="1" />
    <path d="M79 63 80 69 83 67 86 69 85 63" fill="#ff8065" />
    <path d="M56 53q2-3 4 0t5 0h12" stroke="#756055" strokeWidth="1.4" />
    <path className={s.ink} d="M55 58l2-1 2 2 2-2 2 1h2l1-1 1 2 1-2 2 1" pathLength="1" stroke="#514854" strokeWidth="1.5" />
    <path className={s.arm} d="M38 55Q45 51 55 47L57 54Q49 57 43 61Q37 62 38 55Z" fill="#f5a623" />
    <g className={s.pen}>
      <g transform="rotate(44 55 58)">
        <path d="M55 58 51.5 50H58.5Z" fill="#f7bf81" stroke="#ab683e" strokeWidth=".8" />
        <path d="M55 58 53.7 55H56.3Z" fill="#36303a" stroke="#36303a" />
        <rect x="51.5" y="31" width="7" height="19" rx="1" fill="#ffbf38" stroke="#9d5f31" strokeWidth=".9" />
        <path d="M53.5 33V48" stroke="#fff09d" strokeWidth="1.6" />
        <rect x="51" y="26" width="8" height="7" rx="2" fill="#ff887d" />
        <path d="M51 33H59" stroke="#bcd2d4" strokeWidth="3.6" strokeLinecap="butt" />
      </g>
      <g transform="rotate(-14 56 49)">
        <rect x="49" y="44" width="14.5" height="10" rx="5" fill="#ffd5a0" stroke="#c97a30" strokeWidth=".9" />
        <path d="M59 47.5h4M59 50.5h4" stroke="#dd9255" strokeWidth="1" />
      </g>
    </g>
  </g>
}

export function Checklist() {
  return <g data-checklist="">
    <g transform="rotate(5 76 54)">
      <rect x="60" y="27" width="33" height="38" rx="4" fill="#368b89" stroke="#296e72" />
      <rect x="63" y="30" width="27" height="32" rx="1.5" fill="#fff3d8" />
      <path d="M70 32v-4h4a3 3 0 0 1 6 0h4v4Z" fill="#f7b649" stroke="#c47c2a" />
      <circle cx="77" cy="28" r="1" fill="#fff6d8" />
      {[38, 47, 56].map((y, i) => <g key={y} transform={`translate(69 ${y})`}>
        <rect x="-3" y="-3" width="6" height="6" rx="1.3" fill="#e3edda" stroke="#94bdad" strokeWidth=".9" />
        <path d="M7 0H17" stroke="#bda47d" strokeWidth="2.1" />
        <path className={s.tick} style={{ animationDelay: `${i * 1.2}s` }} d="M-3 0l2.4 2.4L4-3" pathLength="1" stroke="#178664" strokeWidth="2.4" />
      </g>)}
    </g>
    <g className={s.lens}>
      <path d="M62 46 48 59" stroke="#604030" strokeWidth="7.2" />
      <path d="M62 46 48 59" stroke="#da8145" strokeWidth="4.6" />
      <circle cx="70" cy="38" r="10.9" fill="#9be4ff" fillOpacity=".3" stroke="#334f69" strokeWidth="3.3" />
      <circle cx="70" cy="38" r="11.4" stroke="#9bcce6" strokeWidth="1.5" />
      <path d="M63 36q.8-3.8 5-5.1" stroke="white" strokeWidth="2.2" />
      <path d="M77 40l-.8 1.4" stroke="white" strokeWidth="1.6" />
      <g transform="rotate(-32 52 54)">
        <rect x="45" y="49" width="14" height="10" rx="5" fill="#ffd5a0" stroke="#c97a30" strokeWidth=".7" />
        <path d="M55 52h3M55 55h3" stroke="#dd9255" strokeWidth="1" />
      </g>
    </g>
  </g>
}

export function Book() {
  return <>
    <path d="M38 46Q50 43 64 49Q76 43 90 46L88 63Q76 61 64 66Q52 61 40 63Z" fill="#468d89" stroke="#78c5b7" strokeWidth="1.6" />
    <path d="M41 43Q53 41 64 47Q75 41 87 43L86 60Q75 58 64 63Q53 58 42 60Z" fill="#ffe3b6" />
    <path d="M64 47Q75 41 87 43L86 60Q75 58 64 63Z" fill="#fff3d9" />
    <path d="M46 48q7 0 13 3m-13 1q7 0 12 3m11-4q7-3 13-3m-13 7q5-2 9-2" stroke="#bf9163" strokeWidth="1.4" />
    <path d="M78 43v9l2.5-2 2.5 1v-9Z" fill="#eb7958" />
    <path className={s.sheet} d="M64 47Q74 39 86 42L85 59Q75 57 64 63Z" fill="#fff2d8" stroke="#dcaf7d" strokeWidth=".9" />
  </>
}

export function Garden() {
  return <>
    <path d="M86 52h20l-3 11q-7 3-14 0Z" fill="#cc7652" />
    <rect x="84" y="49" width="24" height="6" rx="2" fill="#f19e69" />
    <path d="M88 50h16" stroke="#885337" strokeWidth="2" />
    <g className={s.sprout}>
      <path d="M96 50q2-9-3-14" stroke="#97cd84" strokeWidth="2" />
      <path d="M96 42Q84 42 83 31Q95 31 96 42" fill="#8ace91" />
      <path d="M96 42Q96 28 110 27Q109 39 96 42" fill="#b5df81" />
    </g>
    <g className={s.can}>
      <path d="M57 48C42 40 41 60 58 58" stroke="#71b8ca" strokeWidth="3" />
      <path d="M66 50L79 34l2 2-11 21Z" fill="#70acbd" />
      <path d="M76 32l7 5" stroke="#abe4e6" strokeWidth="3" />
      <path d="M54 44h17v15q-8 5-17 0Z" fill="#78c6d4" />
      <path d="M54 44h17m-14 4v6" stroke="#bef0ed" strokeWidth="2" />
    </g>
    <path className={s.drops} d="M89 40l1 2m3-3 1 1m-6 5 1 1" stroke="#91daff" strokeWidth="2.2" />
  </>
}

export function PaperPlane() {
  return <>
    <path className={s.trail} d="M61 34Q77 34 91 20" stroke="#9ed7f4" strokeDasharray="3 4" strokeWidth="1.4" />
    <g className={s.plane}>
      <path d="M70 21L99 12 90 33 82 26 77 29 78 24Z" fill="#d8f1ff" />
      <path d="M78 24L99 12 82 26 77 29Z" fill="#72add2" />
      <path d="M82 26L99 12 90 33Z" fill="#99d7ff" />
    </g>
  </>
}

export function Launch({ deploying }: { deploying: boolean }) {
  const fins = deploying ? '#56b9ca' : '#ef7163'
  return <>
    <rect x="45" y="58" width="23" height="7" rx="2" fill="#87929b" />
    <rect className={s.button} x="49" y="53" width="15" height="6" rx="2" fill="#ff7f70" />
    {deploying && <path className={s.signal} d="M49 62h2m4 0h2m4 0h2" stroke="#99ffd5" strokeWidth="1.8" />}
    <g transform={deploying ? 'translate(-2 7) scale(.89)' : undefined} data-deployment={deploying ? '' : undefined}>
      <path d="M73 63h33" stroke="#88959f" strokeWidth="3" />
      <g className={s.rocket}>
        <path className={s.flame} d="M84 50Q84 59 90 64Q96 58 96 50" fill="#ffaf47" />
        <path d="M84 38Q76 41 76 55L85 50H95L104 55Q104 41 96 38Z" fill={fins} />
        <path d="M84 51Q77 29 90 18Q103 29 96 51Z" fill="#ffefdb" />
        <path d="M82.5 29Q85 22 90 18Q95 22 97.5 29Z" fill={deploying ? '#f78a42' : '#ff8173'} />
        <circle cx="90" cy="37" r="4.4" fill="#8fdbeb" stroke="#507e99" strokeWidth="1.8" />
        {deploying && <path d="M88 36l1.5-1m-7 12h16" stroke="#43a1b6" strokeWidth="1.8" />}
        <path d="M85 51h10" stroke="#6c8497" strokeWidth="3" />
      </g>
      <path className={s.cloud} d="M69 62q0-6 8-5 2-8 9-5 4-8 10 0 8-1 8 5 7-1 7 5Z" fill="#dce9e9" />
    </g>
  </>
}
