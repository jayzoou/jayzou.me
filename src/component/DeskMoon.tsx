// Project the terminator onto the disc. The visible limb stays circular
// while the inner arc moves from a crescent through a half to a full disc.
export default function DeskMoon({ lit, waning, shadow = '#242b54' }: { lit: number; waning: boolean; shadow?: string }) {
  const edge = 7 * (1 - 2 * lit)
  return <g transform={waning ? 'scale(-1 1)' : undefined}>
    <circle r="7" fill={shadow} stroke="#adbcdb" strokeOpacity=".28" strokeWidth=".6" />
    {lit > .008 && (lit >= .992 ? <circle r="7" fill="#fff0b6" /> :
      <path d={`M0-7A7 7 0 0 1 0 7A${Math.abs(edge)} 7 0 0 ${edge > 0 ? 0 : 1} 0-7Z`} fill="#fff0b6" />)}
    {lit > .68 && <path d="M2-3h.3M4 .5h.1M.3 3.6h.6" stroke="#e4c687" strokeOpacity=".6" strokeWidth="1.8" strokeLinecap="round" />}
  </g>
}
