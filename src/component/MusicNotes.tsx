import s from './MusicNotes.module.css'

function Note({ pair, color }: { pair?: boolean; color: string }) {
  return <g fill={color} stroke="#443446" strokeWidth=".7" paintOrder="stroke">
    <path d={pair ? 'M-5 3V-7L6-9V1H4V-5L-3-4V3Z' : 'M-1 4V-8Q0-9 2-7L6-4V0L1-4V4Z'} />
    <ellipse cx={pair ? -7 : -3} cy={pair ? 3 : 4} rx="3.2" ry="2.4" />
    {pair && <ellipse cx="2" cy="1" rx="3.2" ry="2.4" />}
  </g>
}

export default function MusicNotes({ solo, stretching }: { solo: boolean; stretching?: boolean }) {
  // The left side stays clear of the notebook, lens, rocket and lamp at work.
  return <g data-notes={solo ? 'solo' : 'work'} className={s.notes}
    transform={solo ? 'translate(89 34)' : stretching ? 'translate(79 20) scale(.66)' : 'translate(3 42) scale(.72)'}>
    <g className={s.chord}><Note pair color="#91e8ff" /></g>
    <g transform={solo ? 'translate(16 0)' : 'translate(-9 0)'}>
      <g className={s.gold}><Note color="#ffd274" /></g>
    </g>
    {solo && <g transform="translate(12 -22)">
      <g className={s.pink}><Note color="#ff9daf" /></g>
    </g>}
  </g>
}
