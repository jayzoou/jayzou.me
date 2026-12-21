import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { Experiment } from '../../js-core/Reading'
import { Playback } from '../../../lab/Playback'
import { pairs, puzzles, track, type Swap } from '../../../../lib/lab/ticket'
import styles from './Intuition.module.css'

export function Usher({ dark = false }: { dark?: boolean }) {
  return <g transform="translate(316 62)" stroke="#412b25" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
    <path fill={dark ? '#777a82' : '#f99945'} d="M-56 44Q-77 24-56-5L-56-43Q-55-52-45-47L-22-29Q0-37 22-29L47-47Q56-53 56-41L56-6Q78 23 56 44Z" />
    <path fill="#f78274" stroke="none" d="M-48-35L-31-23 -47-13ZM48-35L31-23 47-13Z" />
    {!dark && <path stroke="#c8632f" strokeWidth="6" d="M-14-25l3 10M0-27v14M14-25l-3 10" />}
    <ellipse cy="26" rx="44" ry="23" fill={dark ? '#ebdfd0' : '#ffeac3'} stroke="none" />
    {[-1, 1].map(sign => <g key={sign} transform={'scale(' + sign + ' 1)'}>
      <ellipse cx="24" cy="5" rx="7" ry="9.5" fill="#382a22" />
      <circle cx="22" cy="2" r="2.7" stroke="none" fill="#fff5dc" />
      <ellipse cx="41" cy="17" rx="8" ry="4.5" fill="#ed785e" stroke="none" />
      <path strokeWidth="2" d="M49 14l24-6m-22 15 26 3" />
    </g>)}
    <path fill="#ef8872" d="M-5 14H5L0 19Z" />
    <path d="M0 19v3q-6 8-12 1m12-1q6 8 12 1" fill="none" strokeWidth="2.5" />
    <path fill={dark ? '#aaa7a3' : '#f9b261'} d="M-56 49c-2-25 32-25 32 0q-10 10-32 0M24 49c-2-25 32-25 32 0q-10 10-32 0" />
    <path d="M-46 45v6m10-6v6M34 45v6m10-6v6" strokeWidth="2" />
  </g>
}

function Ticket() {
  return <g transform="rotate(-9)" stroke="#7e3c28" strokeWidth="2" strokeLinejoin="round">
    <path d="M-57-30H57V-8a8 8 0 0 0 0 16v22H-57V8a8 8 0 0 0 0-16Z" fill="#ffce78" />
    <path d="M-43-22H25V22H-43Z" fill="#fff0bc" />
    <path d="M34-29V29" strokeDasharray="4 4" />
    <path d="M-9-16l5 10 12 2-9 8 2 12-10-6-11 6 2-12-8-8 12-2Z" fill="#e27338" />
    <path d="M41-18h8m-8 5h8m-8 8h8m-8 4h8m-8 7h8m-8 5h8m-8 7h8" />
  </g>
}

function Counter({ moves, step }: { moves: Swap[]; step: number }) {
  const positions = [1, 2, 3].map(start => track(start, moves)[step])
  return <svg viewBox="0 0 632 298" className={styles.cinema} role="img"
    aria-label={['电影票', '信封', '钥匙'].map((name, i) => name + '在 ' + positions[i] + ' 号柜').join('，')}>
    <defs>
      <linearGradient id="foyer" x2="0" y2="1">
        <stop stopColor="#396866" /><stop offset="1" stopColor="#193938" />
      </linearGradient>
      <linearGradient id="cubby" x2="0" y2="1">
        <stop stopColor="#142b2e" /><stop offset="1" stopColor="#355451" />
      </linearGradient>
    </defs>
    <rect width="632" height="298" fill="url(#foyer)" />
    <path d="M130 0h90l-92 106H14ZM233 0h27l-78 106h-27Z" fill="#ffefbe" opacity=".06" />
    {[0, 1].map(i => <g key={i} transform={i ? 'translate(632 0) scale(-1 1)' : ''}>
      <path fill="#a44539" d="M0 0H111Q87 53 29 69L51 107H0Z" />
      <path fill="#6f302d" d="M13 0h18Q26 42 14 62L9 101H0V70Q17 20 13 0M65 0h15Q64 31 32 58Q54 28 65 0M33 69L51 107H34L23 72Z" />
      <path d="M0 77Q107 58 119 0M0 62L32 75" stroke="#efbb68" fill="none" strokeWidth="5" />
      <path d="M99 0Q150 30 262 5" fill="none" stroke="#142c29" strokeWidth="2" />
      {[123, 159, 196, 233].map((x, n) => <g key={x} transform={'translate(' + x + ' ' + [16, 21, 20, 17][n] + ')'}>
        <circle r="12" fill="#fcd672" opacity=".12" /><circle r="5" fill="#ffdd8c" />
      </g>)}
      <path d="M142 42l3 11 10 3-10 3-3 12-3-12-10-3 10-3ZM199 62l2 7 7 2-7 2-2 8-2-8-7-2 7-2Z" fill="#e6c894" />
    </g>)}
    <rect y="109" width="632" height="189" fill="#50847a" />
    <path d="M0 111H632M0 291H632" stroke="#213936" strokeWidth="11" />
    <path d="M0 103H632M0 284H632" stroke="#d28d53" strokeWidth="10" />
    <path d="M0 99H632M0 280H632" stroke="#ffda9b" strokeWidth="3" />
    <Usher />
    {[1, 2, 3].map(box => <g key={box} transform={'translate(' + (316 + (box - 2) * 202) + ' 0)'}>
      <rect x="-88" y="130" width="176" height="136" rx="10" fill="#386961" stroke="#294440" strokeWidth="3" />
      <rect x="-79" y="168" width="158" height="88" rx="6" fill="url(#cubby)" stroke="#80ad95" strokeWidth="3" />
      <ellipse cy="241" rx="58" ry="7" fill="#162b2a" opacity=".62" />
      <rect x="-32" y="135" width="64" height="27" rx="6" fill="#ffe1a4" stroke="#765332" strokeWidth="2" />
      <text textAnchor="middle" y="157" fill="#573623" fontSize="24" fontWeight="700">{box}</text>
      <path d="M-22 149h1M22 149h1" stroke="#916d41" strokeWidth="4" strokeLinecap="round" />
    </g>)}
    {positions.map((box, i) => <g key={i} transform={'translate(' + (316 + (box - 2) * 202) + ' 211)'} className={styles.item}>
      {i === 0 ? <Ticket /> : i === 1 ? <g transform="rotate(7)" stroke="#6b614e" strokeWidth="2.5">
        <rect x="-46" y="-27" width="92" height="54" rx="4" fill="#ead2a3" />
        <path d="M-45 25L0-5 45 25M-45-25L0 7 45-25" fill="#f9eac6" />
        <circle cy="5" r="9" fill="#bc5445" />
      </g> : <g transform="rotate(-18)" fill="none" stroke="#efc671" strokeWidth="11">
        <circle cx="-26" r="19" /><path d="M-7 0H49M26 0V14M43 0V19" />
        <path d="M-40-3q4-15 20-11M-5-3h53" stroke="#fff1b0" strokeWidth="3" />
      </g>}
    </g>)}
  </svg>
}

function Puzzle({ moves, reset }: { moves: Swap[]; reset: () => void }) {
  const [choice, choose] = useState<number>()
  const [step, seek] = useState(0)
  const [playing, play] = useState(false)
  const path = track(1, moves)
  const end = path[moves.length]
  const solved = choice !== undefined
  const finished = step === moves.length
  return <>
    <Counter moves={moves} step={step} />
    <ol className={styles.moves} aria-label="交换记录">
      {moves.map((move, i) => <li key={i} aria-current={step === i + 1 ? 'step' : undefined}>
        <small>第 {i + 1} 次</small>{pairs[move].join(' ⇄ ')}
      </li>)}
    </ol>
    {solved && <div className={styles.ticketAnswer} role="status">
      <b>{finished ? (choice === end ? '找到了！' : '你猜 ' + choice + ' 号，') : step ? '第 ' + step + ' 次交换后，' : '一开始，'}票在 {path[step]} 号柜。</b>
      <span>{path.slice(0, step + 1).join(' → ')}</span>
    </div>}
    {!solved && <div className={styles.row} role="group" aria-label="最后，电影票在几号柜？">
      <b>票在</b>
      {[1, 2, 3].map(box => <button type="button" key={box} aria-pressed={box === choice}
        onClick={() => {
          choose(box)
          if (!solved) play(true)
        }}>{box} 号柜</button>)}
    </div>}
    {solved && <>
      <Playback label="电影票回放" step={step} last={moves.length} seek={seek} control={{ playing, play }} delay={950} />
      <button type="button" className={styles.quiet} onClick={reset}><RotateCcw size={15} aria-hidden />再猜一次</button>
    </>}
  </>
}

export function Cinema() {
  const [round, select] = useState(0)
  const [take, reset] = useState(0)
  return <Experiment>
    <section className={'lesson-panel ' + styles.lab + ' ' + styles.opening} aria-label="找电影票">
      <div className={styles.tabs} role="group" aria-label="换一道题">
        {puzzles.map(({ name }, i) => <button type="button" key={name} aria-pressed={round === i} onClick={() => select(i)}>{name}</button>)}
      </div>
      <Puzzle key={round + '-' + take} moves={puzzles[round].moves} reset={() => reset(take + 1)} />
    </section>
  </Experiment>
}
