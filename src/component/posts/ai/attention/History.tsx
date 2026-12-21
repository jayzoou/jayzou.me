import { useMemo, useState } from 'react'
import { cluePosition, nouns, prompt, read, rounds } from '../../../../lib/lab/attention'
import { Choices, Lab, Percent, Score } from './Lesson'
import s from './Attention.module.css'

const line = prompt()
const checkpoints = [0, 30, rounds]
const x = (step: number) => 40 + step * 260 / rounds
const y = (value: number) => 110 - 100 * value

function Replay({ history }: { history: Float64Array[] }) {
  const [step, seek] = useState(0)
  const series = useMemo(() => history.map(w => {
    const { first, winner, probabilities } = read(w, line)
    const p = first[cluePosition].weights
    return { shares: [p[2], p[4]], winner, probabilities }
  }), [history])
  const { shares, winner, probabilities } = series[step]
  const close = step === 14 || step === 15
  const next = step === 14 ? 15 : 14
  return <>
    <strong>「还活着」从哪儿取？</strong>
    <div className={s.paper}>
      <div className={s.row}>
        <b>鱼 <Percent x={shares[0]} /></b>
        <strong className={s.cool}>冰箱 <Percent x={shares[1]} /></strong>
      </div>
      <svg viewBox="0 0 312 137" className={s.graph} role="img"
        aria-label="从训练前到第 60 轮，实线是鱼分到的份额，虚线是冰箱分到的份额。">
        {[1, .5, 0].map(p => <g key={p}>
          <text x="35" y={y(p) + 4} textAnchor="end">{p * 100}%</text>
          <path d={'M40 ' + y(p) + 'H300'} stroke="var(--lab-line)" />
        </g>)}
        {checkpoints.map(n => <text key={n} textAnchor="middle" x={x(n)} y="130">{n}</text>)}
        <path d={'M' + x(step) + ' 6v108'} stroke="var(--color-muted)" />
        {shares.map((p, i) => <g key={i} stroke={i ? 'var(--color-info)' : 'var(--color-brand)'}>
          <polyline points={series.map((item, j) => x(j) + ',' + y(item.shares[i])).join(' ')}
            strokeDasharray={i ? '4 3' : undefined} strokeWidth="2.25" fill="none" />
          <circle cx={x(step)} cy={y(p)} r={i ? 2.5 : 5} strokeWidth="2" fill="var(--color-bg)" />
        </g>)}
      </svg>
      <small>横轴是训练轮次。实线看鱼，虚线看冰箱。另七处没画。</small>
    </div>
    <div className={s.row}><strong>第 {step} 轮</strong><Score w={history[step]} /></div>
    <input className={s.timeline} type="range" min="0" max={rounds} value={step}
      aria-label="训练轮次" aria-valuetext={'第 ' + step + ' 轮'}
      onChange={e => seek(e.currentTarget.valueAsNumber)} />
    <Choices label="跳到这一轮" options={['训练前', '第 30 轮', '第 60 轮']}
      index={checkpoints.indexOf(step)} select={i => seek(checkpoints[i])} />
    <div className={s.row} aria-live="polite">
      <span>这题填 <b>{nouns[winner]}</b></span><span>答案概率 <Percent x={probabilities[winner]} /></span>
    </div>
    <div className={s.duel}>
      <small>{close ? <>填鱼 <Percent x={probabilities[0]} />，填虾 <Percent x={probabilities[1]} />。{step === 14 ?
        '再练一轮，谁涨得快？' : '鱼也涨了，虾涨得更多。'}</> : '只拿这道新题来考，不拿它来练。'}</small>
      <button type="button" onClick={() => seek(next)}>看第 {next} 轮</button>
    </div>
  </>
}

export function History() {
  return <Lab title="看份额怎么变" action="回放训练">{(_, history) => <Replay history={history} />}</Lab>
}
