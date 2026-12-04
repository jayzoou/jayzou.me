// Each path follows the pen's centerline, so the letters are written rather than outlined.
const strokes = [
  'M20 25 C18 35 16 47 11 53 C6 59 2 53 7 49 C12 45 21 41 27 33',
  'M21 16 L21.5 15',
  'M43 28 C38 20 27 29 28 37 C29 47 39 38 43 27 L40 39 C39 44 44 41 49 34',
  'M52 26 C49 34 46 45 54 39 L63 25 C59 38 57 52 50 57 C43 62 40 55 48 50 L65 39',
  'M82 29 C87 22 97 23 99 26 L82 41 C90 37 98 45 104 37',
  'M116 25 C105 23 100 42 109 43 C118 44 124 25 116 25 C114 31 120 34 126 29',
  'M130 26 C126 36 124 44 131 41 C136 38 139 30 141 26 L137 38 C135 47 143 44 151 35',
  'M70 55 C94 50 125 52 158 47',
]

const HandwrittenName = ({ animateUnderline }: { animateUnderline: boolean }) => <svg className={animateUnderline ? "handwritten-name is-writing" : "handwritten-name"} viewBox="0 0 170 64" width="132" height="44" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
  {strokes.map(d => <path key={d} d={d} pathLength="1" />)}
</svg>

export default HandwrittenName
