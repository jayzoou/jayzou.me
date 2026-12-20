import s from './DeskCat.module.css'

export function Headphones() {
  return <g data-headphones="">
    <path d="M5 31C5 -5 59 -5 59 31" stroke="#343941" strokeWidth="5.4" />
    <path d="M5 29C5 -5 59 -5 59 29" stroke="#99afc5" strokeWidth="3.2" />
    <path d="M19 7Q32 1 45 7" stroke="#d9e6ee" strokeWidth="1.6" />
    {[false, true].map(right => <g key={String(right)} transform={right ? 'translate(64 0) scale(-1 1)' : undefined}>
      <rect x="4" y="23" width="8" height="17" rx="3.5" fill="#313947" />
      <rect x=".5" y="24.5" width="7.5" height="14" rx="3.5" fill="#84abc6" stroke="#bce1f3" strokeWidth="1" />
      <path d="M4 28v6" stroke="#324f69" strokeWidth="2" />
    </g>)}
  </g>
}

export function RecordPlayer() {
  return <>
    <rect x="67" y="54" width="42" height="11" rx="3" fill="#bb7050" />
    <path d="M67 56l6-12h31l5 12Z" fill="#ffc185" />
    <ellipse cx="86" cy="51" rx="14" ry="5" fill="#383943" stroke="#62545b" strokeWidth="1.4" />
    <ellipse cx="86" cy="51" rx="5" ry="2.1" fill="#ff786b" />
    <path d="M78 49l2 1m12 2 2 1" stroke="#a1a5b4" strokeWidth="1.5" />
    <path d="M102 46v6l-6 2" stroke="#564a4a" strokeWidth="2.6" />
    <path d="M70 57h36" stroke="#ffda9e" strokeWidth="1.6" />
    <circle cx="102" cy="61" r="1.7" fill="#fff1c8" />
    <path d="M73 61h11" stroke="#804d45" strokeWidth="1.6" />
    <g className={s.notes}>
      <path d="M83 30V19l10-2v10M83 22l10-2" stroke="#91cdfb" strokeWidth="2" />
      <ellipse cx="80.5" cy="30" rx="3.5" ry="2.5" fill="#91cdfb" />
      <ellipse cx="90.5" cy="27" rx="3.5" ry="2.5" fill="#91cdfb" />
      <path d="M105 36v-9l4 2" stroke="#ffbf70" strokeWidth="2" />
      <ellipse cx="103" cy="36" rx="3" ry="2.5" fill="#ffbf70" />
    </g>
  </>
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

export function Launch() {
  return <>
    <rect x="45" y="58" width="23" height="7" rx="2" fill="#87929b" />
    <rect className={s.button} x="49" y="53" width="15" height="6" rx="2" fill="#ff7f70" />
    <path d="M73 63h33" stroke="#88959f" strokeWidth="3" />
    <g className={s.rocket}>
      <path className={s.flame} d="M84 50Q84 59 90 64Q96 58 96 50" fill="#ffaf47" />
      <path d="M84 38Q76 41 76 55L85 50H95L104 55Q104 41 96 38Z" fill="#ef7163" />
      <path d="M84 51Q77 29 90 18Q103 29 96 51Z" fill="#ffefdb" />
      <path d="M82.5 29Q85 22 90 18Q95 22 97.5 29Z" fill="#ff8173" />
      <circle cx="90" cy="37" r="4.4" fill="#8fdbeb" stroke="#507e99" strokeWidth="1.8" />
      <path d="M85 51h10" stroke="#6c8497" strokeWidth="3" />
    </g>
    <path className={s.cloud} d="M69 62q0-6 8-5 2-8 9-5 4-8 10 0 8-1 8 5 7-1 7 5Z" fill="#dce9e9" />
  </>
}
