import { useState } from 'react'
import { Experiment } from '../../js-core/Reading'
import { Playback } from '../../../lab/Playback'
import { opening, square } from '../../../../lib/lab/othello'
import styles from './Intuition.module.css'

export function Board() {
  const [covered, cover] = useState(false)
  const [guess, choose] = useState<number>()
  const [step, seek] = useState(0)
  const [fourth, change] = useState('C5')
  const [playing, play] = useState(false)
  const moves = ['D3', 'C3', 'C4', fourth].slice(0, step)
  const { board, turn, flipped, options } = opening(moves)
  const history = moves.map((_, index) => opening(moves.slice(0, index + 1)).board[27])
  const last = moves[step - 1]
  const report = step ? (turn === 1 ? '白' : '黑') + '棋下在 ' + last + '，翻转了 ' + flipped.map(square).join('、') + '。'
    : '找到金圈里的白棋，盯住它看三步。'
  function showMove(index: number) {
    seek(index)
    choose(undefined)
    if (index === 3) play(false)
  }
  return <Experiment>
    <section className={'lesson-panel ' + styles.lab} aria-label="从棋谱还原棋盘">
      <div className={styles.header}>
        <b>盯住 D4 这枚棋</b>
        <button type="button" aria-pressed={covered} onClick={() => { choose(undefined); cover(!covered) }}>{covered ? '揭开棋盘' : '盖住棋盘'}</button>
      </div>
      <div className={styles.game}>
        {covered ? <div className={styles.cover}>只读棋谱。<br />D4 现在是什么颜色？</div> : <svg className={styles.board} viewBox="0 0 306 306" role="img" aria-label={report + (step === 4 ? '可落子位置为 ' + options.join('、') : '')}>
          <defs>
            <radialGradient id="dark-stone" cx=".35" cy=".25" r=".75">
              <stop stopColor="#596267"/><stop offset="1" stopColor="#101416"/>
            </radialGradient>
            <radialGradient id="light-stone" cx=".35" cy=".25" r=".75">
              <stop stopColor="#fffef4"/><stop offset="1" stopColor="#d0cebf"/>
            </radialGradient>
          </defs>
          <rect width="306" height="306" rx="10" fill="#205447" />
          {Array.from('ABCDEFGH', (letter, i) => <g key={letter} fontSize="12" fill="#d3ead9" textAnchor="middle">
            <text x={38 + i * 34} y="15">{letter}</text><text x="11" y={42 + i * 34}>{i + 1}</text>
          </g>)}
          {board.map((value, index) => {
            const name = square(index)
            return <g key={name} transform={'translate(' + (38 + index % 8 * 34) + ' ' + (38 + Math.floor(index / 8) * 34) + ')'}>
              <rect x="-17" y="-17" width="34" height="34" stroke="#193e35" fill={name === last ? '#ba8146' : '#387e65'} />
              {value !== 0 && <g key={value} className={styles.stone}>
                <circle cy="1.5" r="14" fill="#173f34" />
                <circle r="14" fill={value === 1 ? 'url(#dark-stone)' : 'url(#light-stone)'} />
                {(step < 4 ? name === 'D4' : flipped.includes(index)) && <circle r="15.4" fill="none" stroke="#ffce73" strokeWidth="2" />}
              </g>}
              {step === 4 && options.includes(name) && <circle r="4.5" fill="#ffdc86" />}
            </g>
          })}
        </svg>}
        <div className={styles.boardInfo}>
          <div className={styles.note}>棋谱只记落子位置</div>
          <div className={styles.notation}>{moves.length ? moves.join('  ') : '还没落子'}</div>
          {covered && step > 0 && <div className={styles.row}>
            {[1, -1].map(n => <button type="button" key={n} disabled={playing}
              onClick={() => { choose(n); cover(false) }}>{n === 1 ? '猜黑棋' : '猜白棋'}</button>)}
          </div>}
          {!covered && <>
            {guess !== undefined && <b role="status">{guess === board[27] ? '猜对了。' : '再数数翻了几次。'}D4 是{board[27] === 1 ? '黑' : '白'}棋。</b>}
            <div className={styles.note}>D4 的颜色从开局起怎样变？</div>
            <div className={styles.history}>
              {[-1, ...history].map((value, i) => <span key={i}>
                <i data-black={value === 1} />{value === 1 ? '黑' : '白'}
              </span>)}
            </div>
            <div aria-live="polite">{report}</div>
            {step === 3 && <b>棋谱里有 D4 吗？</b>}
            {step === 4 && <div><b>{turn === 1 ? '黑' : '白'}棋可选 {options.length} 处</b><br/>{options.join(' · ')}</div>}
            <details className={styles.more}>
              <summary>对照每一手和 D4</summary>
              {moves.length ? moves.map((move, i) => <div key={move} className={styles.path}>
                <b>{move}</b><span>D4 {i && history[i - 1] === 1 ? '黑' : '白'} → {history[i] === 1 ? '黑' : '白'}</span>
              </div>) : '开局时 D4 是白的。先走一步。'}
            </details>
          </>}
        </div>
      </div>
      <Playback label="棋谱回放" step={step} last={4} seek={showMove} control={{ playing, play }} delay={1500} />
      {!step && !playing && <button type="button" onClick={() => { cover(true); showMove(3) }}>直接看三手棋谱，先猜再揭开</button>}
      {step >= 3 && <div className={styles.row} role="group" aria-label="改变第四手">
        <b>想多走一步？</b>
        {['C5', 'E3'].map(move => <button type="button" key={move} aria-pressed={step === 4 && fourth === move}
          onClick={() => { play(false); change(move); showMove(4) }}>{move}</button>)}
      </div>}
      {!covered && step === 4 && <div className={styles.note}>金点是黑棋能下的地方。换个第四手，看看 B5 还行不行。</div>}
      <div className={styles.note}>这里按棋规翻子。模型自己学到了什么，见下文。</div>
    </section>
  </Experiment>
}
