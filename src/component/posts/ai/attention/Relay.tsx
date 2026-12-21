import { useId, useState } from 'react'
import { cluePosition, nouns, prompt, read } from '../../../../lib/lab/attention'
import { Choices, Lab, Percent } from './Lesson'
import s from './Attention.module.css'

const fish = 2
const line = prompt()
const cuts = [undefined, fish, cluePosition]
const pct = (n: number) => (n * 100).toFixed(2) + '%'

// The static diagram stays in the article without running the worker.
function Route({ via = .9916, direct = .0065, first = .9718 }: { via?: number; direct?: number; first?: number }) {
  const id = useId()
  const arrow = 'url(#' + id + ')'
  return <svg viewBox="0 0 328 148" className={s.graph} role="img"
    aria-label={'第一层，还活着从鱼取了 ' + pct(first) + '。第二层，说的是从还活着取了 ' +
      pct(via) + '，从鱼直接取了 ' + pct(direct) + '。'}>
    <defs>
      <marker id={id} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8"
        markerUnits="userSpaceOnUse" orient="auto">
        <path d="M0 0L8 4L0 8Z" fill="var(--color-brand)" />
      </marker>
    </defs>
    <g textAnchor="middle" fontSize="15">
      <text x="25" y="17">原词</text><text x="149" y="17">第一层</text><text x="285" y="17">第二层</text>
    </g>
    <g textAnchor="middle" fontSize="14" fill="var(--color-brand)" stroke="var(--color-brand)">
      <path d="M45 63H109" strokeWidth="3" markerEnd={arrow} />
      <text x="77" y="51" stroke="none">{pct(first)}</text>
      {via ? <>
        <path d="M188 63H245" strokeWidth="3" markerEnd={arrow} />
        <text x="217" y="51" stroke="none">{pct(via)}</text>
      </> : <path d="M190 63h16m21 0h16m-32 -6l11 12m-11 0l11 -12" strokeWidth="2" stroke="var(--color-danger)" />}
      {direct ? <>
        <path d="M176 124H259Q285 124 285 100V85" fill="none" strokeWidth={direct < .1 ? 1.5 : 3} markerEnd={arrow} />
        <text x="226" y="112" stroke="none">{pct(direct)}</text>
      </> : <path d="M176 124h34m22 0h27Q285 124 285 100V85M216 118l11 12m-11 0l11 -12"
        strokeWidth="2" stroke="var(--color-danger)" fill="none" />}
    </g>
    {([['鱼', 25, 63, 40], ['还活着', 149, 63, 76], ['说的是', 285, 63, 76], ['鱼', 149, 124, 52]] as const)
      .map(([name, x, y, width], i) => <g key={i}>
        <rect x={x - width / 2} y={y - 19} width={width} height="38" rx="9"
          fill={i === 1 && !via || i === 3 && !direct ? 'var(--color-raised)' : 'var(--color-mark)'} />
        <text x={x} y={y + 6} textAnchor="middle" fontSize="16" fill="var(--color-bright)">{name}</text>
      </g>)}
  </svg>
}

export function Relay() {
  const [choice, set] = useState(0)
  const preview = <figure className={s.diagram} data-knowledge-exclude>
    <Route />
    <figcaption>顺着箭头看。左边是原来的鱼。中间的「鱼」和「还活着」都带上了第一层取回的两个数。</figcaption>
  </figure>
  return <Lab title="只挡最后一步" action="挡一条线" preview={preview}>{w => {
    const block = cuts[choice]
    const { first, answer, probabilities, winner } = read(w, line, block === undefined ? undefined : { block })
    const best = nouns.map((_, i) => i).sort((a, b) => probabilities[b] - probabilities[a]).slice(0, 2)
    const p = answer.weights
    return <>
      <strong>从哪儿取？箭头指向收到数的那一格</strong>
      <div className={s.paper}>
        <Route first={first[cluePosition].weights[fish]} via={p[cluePosition]} direct={p[fish]} />
        <small>第二层其余九处合计 <Percent x={1 - p[cluePosition] - p[fish]} />。挡住一条线，其余按原比例重分。</small>
      </div>
      <Choices label="只挡第二层的一条线" options={['不挡', '挡鱼', '挡还活着']} index={choice} select={set} />
      <div className={s.paper} aria-live="polite">
        <div className={s.row}><strong>填哪个词？</strong><small>八个答案中概率最高的两个</small></div>
        {best.map(i => <div className={s.bar} key={i}>
          <span>{nouns[i]}</span><span><i style={{ width: probabilities[i] * 100 + '%' }} /></span>
          <span><Percent x={probabilities[i]} /></span>
        </div>)}
      </div>
      <small>它选了 {nouns[winner]}。{choice === 0 ? '试试把下面那条细线挡住。' :
        choice === 1 ? '绕道「还活着」的路还通着。' : '从鱼那里拿得多，也能给别的答案加分。'}</small>
    </>
  }}</Lab>
}
