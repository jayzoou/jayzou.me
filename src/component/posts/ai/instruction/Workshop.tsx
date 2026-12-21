import { useState } from 'react'
import { Choices, Panel } from './Panel'
import { completeRule, conditions, probeNumber } from '../../../../lib/lab/codeLesson'
import { SameTotal, Trial } from './Trial'
import { percent } from '../../../../lib/lab/continuation'
import { clues, nouns } from '../../../../lib/lab/attention'
import {
  blank, brief, distribution, empty, endings, full, lead, name, optimize, phrases, prefer,
  replyProbability, restoreOpening, write,
} from '../../../../lib/lab/instruction'
import s from './Workshop.module.css'

const pct = (p: number) => (100 * p).toFixed(2) + '%'

function Bar({ label, p, accent, before }: { label: string; p: number; accent?: boolean; before?: number }) {
  return <div className={s.bar} data-accent={accent}>
    <span>{label}</span>
    <span>
      <i style={{ width: p * 100 + '%' }} />
      {before !== undefined && <i className={s.mark} style={{ left: before * 100 + '%' }} />}
    </span>
    <span>{pct(p)}</span>
  </div>
}

const checkpoints = [1, 8, 14, 15, 60]

function Override({ weights }: { weights: Float64Array }) {
  const [term, pick] = useState(0)
  const [sign, change] = useState(0)
  const symbols = ['>=', '>']
  const result = probeNumber(weights, conditions[term], symbols[sign])
  return <details className={s.math}>
    <summary>固定第 14 轮，我替它写符号</summary>
    <div className={s.sheet}>
      <div className={s.row}>题目 · 金额<Choices label="题目里的词" items={conditions} value={term} change={pick} />20</div>
      <div className={s.row}>return 金额<Choices label="替它写的符号" items={symbols} value={sign} change={change} />？</div>
      <div aria-live="polite">
        <Bar label="接 20" p={result.twenty} accent={result.word === '20'} />
        <Bar label="接 50" p={result.fifty} accent={result.word === '50'} />
        <span>它接了 <b>{result.word}</b>。只列两个候选。</span>
      </div>
    </div>
  </details>
}

export function Code() {
  const [which, select] = useState(0)
  const [at, change] = useState(2)
  return <Panel title="留两行不教" action="在本机练写代码">{({ code }) => {
    const round = checkpoints[at]
    const { words, chances } = completeRule(code[round], conditions[which])
    return <>
      <div className={s.row}>金额
        <Choices label="题目用哪个词" items={conditions} value={which} change={select} />20
      </div>
      <div className={s.sheet} aria-live="polite">
        <small>第 {round} 轮 · 它自己接的五块</small>
        <div className={s.codeLine}>{words.map((word, i) =>
          <span key={i} data-number={i === 3}>{word}</span>)}</div>
        <div className={s.line}>写到第四块，哪个数排第一？</div>
        {chances.map(({ amount, p }) => <div key={amount} className={s.bar} data-accent={words[3] === amount}>
          <span>{amount}</span><span><i style={{ width: p * 100 + '%' }} /></span><span>{percent(p)}</span>
        </div>)}
      </div>
      <Choices label="代码训练轮次" items={checkpoints.map(i => i + ' 轮')} value={at} change={change} />
      <small>{round === 14 ? '换成另一种问法，数字也跟着变了吗？再练一轮呢？' :
        round < 14 ? '像代码了。再对对题目，用的是金额吗？数对吗？' : '来回换「满」和「超过」。哪一块变了？'}</small>
      <Override weights={code[14]} />
    </>
  }}</Panel>
}

export function Receipts() {
  return <Panel title="第五张小票" action="我来出题">{({ code, assistant }) =>
    <Trial draft={completeRule(code[14], conditions[0]).words} assistant={assistant} />
  }</Panel>
}

export function Compare() {
  return <Panel title="该改哪儿？" action="对照三张 11 元">{({ code, assistant }) =>
    <SameTotal draft={completeRule(code[14], conditions[0]).words} weights={assistant[60]} />
  }</Panel>
}

export function Start() {
  const [clue, choose] = useState(0)
  const [supplied, supply] = useState(false)
  return <Panel title="替它开个头" action="在本机练一次">{({ readers, normal }) => {
    const reader = readers[clue]
    const best = reader.indexOf(Math.max(...reader))
    const answer = write(normal[0], 0, nouns, reader, supplied)
    const { probs } = answer.history[0]
    return <>
      <div className={s.row}>阿橘把鱼放进了冰箱，发现它
        <Choices label="换线索" items={clues} value={clue} change={choose} />
      </div>
      <div className={s.sheet} aria-live="polite">
        <div>「它」指什么？ {supplied && <span>它指的是</span>}<b>{answer.text}</b></div>
        <small>它从哪一块接着写？只列三个候选。</small>
        {[blank, lead, name].map(i => <Bar key={i} p={probs[i]} label={i === name ? nouns[best] : phrases[i]}
          accent={probs[i] === Math.max(...probs)} />)}
      </div>
      <button type="button" className={s.primary} onClick={() => supply(!supplied)}>
        {supplied ? '擦掉我写的开头' : '我先写「它指的是」'}
      </button>
      <details className={s.math}>
        <summary>{nouns[best]}的 {pct(probs[name])} 怎么算？</summary>
        写名词的概率 × 名词里{nouns[best]}的份额<br />
        {pct(distribution(normal[0], 0, supplied ? lead : undefined)[name])} × {pct(reader[best])} ≈ {pct(probs[name])}
      </details>
    </>
  }}</Panel>
}

function Curve({ history, at }: { history: ReturnType<typeof write>[]; at: number }) {
  const x = (i: number) => 39 + 243 * i / (history.length - 1)
  const y = (i: number, move: number) => 85 - 76 * history[i].history[0].probs[move]
  return <svg viewBox="0 0 296 109" className={s.curve} role="img"
    aria-label="只写名称时，实线是第一块写鱼的概率，虚线是先写它指的是的概率。横轴是示范训练轮次。">
    <path d="M39 9H282 M39 47H282 M39 85H282" stroke="var(--lab-line)" />
    <g textAnchor="end" fontSize="11">
      <text x="33" y="13">100%</text><text x="33" y="51">50%</text><text x="33" y="89">0%</text>
    </g>
    {[0, 4, 12, 24].map(i => <text key={i} x={x(i)} y="103" textAnchor="middle">{i}</text>)}
    <path d={'M' + x(at) + ' 5v83'} stroke="var(--color-muted)" />
    {[name, lead].map(move => <g key={move} stroke={move === name ? 'var(--color-brand)' : 'var(--color-info)'}>
      <polyline points={history.map((_, i) => x(i) + ',' + y(i, move)).join(' ')} fill="none"
        strokeWidth="2.2" strokeDasharray={move === lead ? '4 3' : undefined} />
      <circle cx={x(at)} cy={y(at, move)} r="4" strokeWidth="2" fill="var(--color-bg)" />
    </g>)}
  </svg>
}

function Rounds({ round, seek, stops, max, label }: {
  round: number; seek: (value: number) => void; stops: number[]; max: number; label: string
}) {
  return <>
    <label className={s.slider}>第 {round} 轮
      <input type="range" min={0} max={max} aria-label={label}
        value={round} onChange={event => seek(event.currentTarget.valueAsNumber)} />
    </label>
    <Choices label="跳到哪一轮" items={stops.map(n => n ? '第 ' + n + ' 轮' : '练前')}
      value={stops.indexOf(round)} change={i => seek(stops[i])} />
  </>
}

export function Demonstrations() {
  const [round, seek] = useState(3)
  const [reverse, swap] = useState(false)
  return <Panel title="教它只写名称" action="重放示范训练">{({ normal, reversed, readers }) => {
    const weights = reverse ? reversed : normal
    const history = weights.map(w => write(w, 1, nouns, readers[0]))
    const answer = history[round]
    const probs = answer.history[0].probs
    const last = weights.length - 1
    return <>
      <div className={s.sheet} aria-live="polite">
        <div className={s.examples}>
          <small>要求</small><small>我教的</small><small>它答的</small>
          <span>只写名称</span><span>{reverse ? '它指的是虾。' : '虾。'}</span><b>{answer.text}</b>
          <span>写整句</span><span>{reverse ? '虾。' : '它指的是虾。'}</span><b>{write(weights[round], 2, nouns, readers[0]).text}</b>
        </div>
        <strong className={s.line}>只写名称，第一笔怎么选？</strong>
        <div className={s.row}><b>实线 鱼 {pct(probs[name])}</b><span className={s.blue}>虚线 它指的是 {pct(probs[lead])}</span></div>
        <Curve history={history} at={round} />
        <div className={s.path}>它写了{answer.history.map(({ word }, i) => <span key={i}>{word}</span>)}</div>
      </div>
      <Rounds label="示范训练轮次" round={round} seek={seek} max={last} stops={[0, 1, 3, 4, last]} />
      <button type="button" onClick={() => { swap(!reverse); seek(last) }}>
        {reverse ? '换回原示范' : '对调两份示范'}，练到第 {last} 轮
      </button>
      <small aria-live="polite">{round === 0 ? '两条线都不高。排第一的是横线。' :
        reverse ? '两份示范已对调。看看第 24 轮。' :
        round < 4 ? '先试第 3 轮，再点第 4 轮。哪一笔先变了？' : '第一笔已经写了鱼，第二笔就可以收工了。'}</small>
    </>
  }}</Panel>
}

export function Vote() {
  const [at, choose] = useState(0)
  return <Panel title="同样选「虾。」" action="换个对手">{({ normal, readers }) => {
    const base = normal[normal.length - 1]
    const rejected = at === 1 ? full : empty
    const w = at ? optimize(base, [{ prompt: 0, chosen: brief, rejected }], 1) : base
    const probability = (weights: Float64Array, path: number[]) => replyProbability(weights, path, readers[0][0])
    return <>
      <div>虾题没提要求。选「虾。」，淘汰哪份？</div>
      <Choices label="落选的回答" items={['练前', '它指的是虾。', '＿＿。']} value={at} change={choose} />
      <div className={s.sheet} aria-live="polite">
        <strong>鱼题 · 整份回答的概率</strong>
        {([[brief, '鱼。'], [full, '它指的是鱼。'], [empty, '＿＿。']] as const).map(([path, label]) =>
          <Bar key={label} label={label} p={probability(w, path)} before={probability(base, path)} accent={path === brief} />)}
        <small>白线是练前。每次从同一份底稿练一轮。</small>
        <div className={s.line}>{at === 0 ? '先看第二行。换个落选的，整句会降到哪儿？' :
          <>短答是{at === 1 ? '整句' : '横线'}的几倍？<br />
            练前 {(probability(base, brief) / probability(base, rejected)).toFixed(2)} 倍，练后 <b>{(probability(w, brief) / probability(w, rejected)).toFixed(2)} 倍</b>。</>}</div>
      </div>
    </>
  }}</Panel>
}

export function Spillover() {
  const [choice, choose] = useState(0)
  const [round, seek] = useState(26)
  const [mode, compare] = useState(0)
  return <Panel title="同一票反复练" action="换三种问法">{({ normal, readers }) => {
    const base = normal[normal.length - 1]
    const long = choice === 0
    const trained = prefer(base, long, round, mode === 2)
    const w = mode === 1 ? restoreOpening(trained, base) : trained
    const answers = endings.map((_, i) => write(w, i, nouns, readers[0]))
    const target = long ? 1 : 2
    const p = answers[target].history[0].probs
    const flip = long ? 27 : 19
    return <>
      <div className={s.row}>虾题没提要求，我选
        <Choices label="更喜欢哪份" items={['它指的是虾。', '虾。']} value={choice} change={choose} />
      </div>
      <div className={s.sheet} aria-live="polite">
        {answers.map((answer, i) => <div className={s.row} key={i}>
          <span>{endings[i]}</span>{i === target ? <b>{answer.text}</b> : <span>{answer.text}</span>}
        </div>)}
        <strong className={s.line}>鱼题 · {endings[target]}，第一笔</strong>
        <Bar label="鱼" p={p[name]} accent={p[name] > p[lead]} />
        <Bar label={phrases[lead]} p={p[lead]} accent={p[lead] > p[name]} />
      </div>
      <Rounds label="偏好训练轮次" round={round} seek={seek} max={40} stops={[0, flip - 1, flip, 40]} />
      <Choices label="怎么做对照" items={['只练一票', '还原底分', '补第二票']} value={mode} change={compare} />
      <small aria-live="polite">{mode === 1 ? '练完所选轮次，再把三种问法共用的四个数换回练前的。' :
        mode === 2 ? '一起练两票。第二票要求「' + endings[target] + '」，选「' + (long ? '虾。' : '它指的是虾。') + '」。' :
          round < flip ? '从第 ' + (flip - 1) + ' 轮走到第 ' + flip + ' 轮。没拿来练的那句要求，还管用吗？' :
            '三种问法，答成了一样。只把共用的底分换回去呢？'}</small>
    </>
  }}</Panel>
}
