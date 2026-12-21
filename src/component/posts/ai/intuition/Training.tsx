import { useContext, useState, type ReactNode } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { Playback } from '../../../lab/Playback'
import { lessonMode } from '../../event-loop/lessonMode'
import { initialWeights, pairs, predict, puzzles, readout, rounds, track, width, type Snapshot, type Swap } from '../../../../lib/lab/ticket'
import { useTraining } from './useTraining'
import styles from './Intuition.module.css'

const initial = initialWeights()
const dial = readout + width - 1
const pauseAt = rounds.indexOf(60)

function adjusted(weights: Float64Array, delta: number) {
  const copy = weights.slice()
  copy[dial] += delta
  return copy
}

function example(moves: Swap[]) {
  const answer = track(1, moves)[moves.length]
  const chance = (weights: Float64Array) => (predict(weights, 1, moves).probabilities[answer - 1] * 100).toFixed(1) + '%'
  return { answer, chance }
}

const first = example(puzzles[0].moves)
const other = example([1])

function Dial() {
  const mode = useContext(lessonMode)
  const [delta, change] = useState(0)
  if (mode === 'read') return null
  const weights = adjusted(initial, delta)
  return <section className={'lesson-panel ' + styles.lab} aria-label="试调一个参数" data-knowledge-exclude>
    <div className={styles.header}><b>只动一个旋钮</b><small>从同一个起点试</small></div>
    <div className={styles.tabs} role="group" aria-label="旋钮位置">
      {['往左拧', '原位', '往右拧'].map((name, i) => <button key={name} type="button" onClick={() => change(i - 1)}
        aria-pressed={delta === i - 1}>{name}</button>)}
    </div>
    <div className={styles.comparison} aria-live="polite">
      {[first, other].map((item, i) => <div key={item.answer} className={styles.result}>
        <span>{i ? '只换 2、3' : '开头那道题'} · 票在 {item.answer} 号柜</span>
        <b>{delta !== 0 && <span className={styles.note}>{item.chance(initial)} → </span>}{item.chance(weights)}</b>
      </div>)}
    </div>
    <div className={styles.note}>{delta ? '同一个旋钮，一道题更有把握了，另一道呢？' : '两道题都从 1 号柜出发。看模型给正确柜号分了多少概率。'}</div>
  </section>
}

function Forecast({ weights }: { weights: Float64Array }) {
  const [question, select] = useState(2)
  const [delta, adjust] = useState(0)
  const { moves } = puzzles[question]
  const answer = track(1, moves)[moves.length]
  const copy = adjusted(weights, delta)
  const { probabilities, guess } = predict(copy, 1, moves)
  return <>
    <div className={styles.tabs} role="group" aria-label="考考小模型">
      {puzzles.map(({ name }, i) => <button type="button" key={name} aria-pressed={question === i} onClick={() => select(i)}>{name}</button>)}
    </div>
    <div className={styles.note}>从 1 号柜出发 · {moves.map(move => pairs[move].join('⇄')).join('　')}</div>
    <div className={styles.result} aria-live="polite">
      <b>{delta ? '手调后' : '模型'}选 {guess} 号柜</b>
      <span>实际在 {answer} 号柜 · {answer === guess ? '猜对了' : '猜错了'}</span>
    </div>
    <div className={styles.bars} aria-label="模型给出的概率">
      {probabilities.map((value, i) => <div key={i} data-best={guess === i + 1}>
        <span>{i + 1} 号柜</span>
        <div><i style={{ width: value * 100 + '%' }} /></div>
        <b>{value < .0001 ? '<0.01' : (value * 100).toFixed(2)}%</b>
      </div>)}
    </div>
    <details className={styles.more}>
      <summary>自己拧一个参数试试</summary>
      <div>第 56 个参数就是上方的旋钮。它参与计算 1 号柜的得分。向右拖到底，再换道题看看。</div>
      <label>第 {dial + 1} 个参数 {weights[dial].toFixed(2)} → {copy[dial].toFixed(2)}
        <input type="range" aria-label={'调整第 ' + (dial + 1) + ' 个参数'} min="-15" max="15" step="0.1" value={delta}
          aria-valuetext={copy[dial].toFixed(2)} onChange={event => adjust(event.currentTarget.valueAsNumber)} />
      </label>
      <button type="button" onClick={() => adjust(0)} disabled={!delta}>恢复参数</button>
      <div className={styles.note}>只改这次试算。切换训练轮次或练习范围会恢复原值。</div>
    </details>
  </>
}

const createTrainer = () => new Worker(new URL('./training.worker.ts', import.meta.url), { type: 'module' })

export function Training({ children }: { children: ReactNode }) {
  const mode = useContext(lessonMode)
  const { result: runs, status, start } = useTraining<Snapshot[][]>(createTrainer)
  const [version, choose] = useState(0)
  const [step, seek] = useState(0)
  const [playing, play] = useState(false)
  const snapshot = runs?.[version][step]
  const weights = snapshot?.weights ?? initial
  if (mode === 'read') return <>{children}</>
  function showRound(index: number) {
    seek(index)
    if (index === pauseAt && !version) play(false)
  }
  const previous = runs?.[version][pauseAt]
  return <>
    <FirstSwap trained={runs?.[1][rounds.length - 1]} status={status} start={start} />
    {children}
    <details className="ticket-method" data-knowledge-exclude>
      <summary>动手调一个参数，再训练两组找票模型</summary>
      <Dial />
      <section className={'lesson-panel ' + styles.lab} data-knowledge-exclude aria-label="训练找票模型">
        <div className={styles.header}>
          <span><SlidersHorizontal size={17} aria-hidden />练习范围</span>
          <b>{step ? '第 ' + rounds[step] + ' 轮' : '训练前'}</b>
        </div>
        <div className={styles.tabs} role="group" aria-label="练习范围">
          {['1～2 次交换', '1～3 次交换'].map((name, i) => <button key={name} type="button" aria-pressed={i === version}
            onClick={() => { choose(i); play(false) }}>{name}</button>)}
        </div>
        {snapshot ? <>
          <Playback label="训练回放" step={step} seek={showRound} last={rounds.length - 1} delay={750}
            control={{ playing, play }} count={rounds[step] + ' 轮'} previous="上一个训练节点" next="下一个训练节点" />
          <div className={styles.scores} aria-live="polite">
            <span>练习题答对 <b>{snapshot.practice} / {version ? 117 : 36}</b></span>
            <span>四步新题答对 <b>{snapshot.test} / 243</b></span>
          </div>
          {step === pauseAt && !version && !playing && <div className={styles.hint}>
            练习题全对了。再练 140 轮，右边的成绩会怎样？
            <button type="button" onClick={() => showRound(rounds.length - 1)}>看第 200 轮</button>
          </div>}
          {previous && step === rounds.length - 1 && !version && <div className={styles.note}>
            第 60 轮还答对了 {previous.test} 道四步题。换成「1～3 次交换」，再看同一份考卷。
          </div>}
        </> : <div className={styles.row}>
          <button className={styles.primary} type="button" onClick={() => { start(); play(true) }} disabled={status === 'running'}>
            {status === 'running' ? '正在训练…' : status === 'error' ? '重新训练' : '开始训练'}
          </button>
          <span className={styles.note} role="status">{status === 'error' ? '训练未完成，可重试或读下方结果。' : '在本机训练两组，各 200 轮。'}</span>
        </div>}
        <hr />
        <div className={styles.note}>单独看一道题 · {step ? "用这一轮的参数作答" : "还没训练，用初始参数试猜"}</div>
        <Forecast key={version + '-' + step} weights={weights} />
        <details className={styles.more}>
          <summary>看看模型里的 {weights.length} 个参数</summary>
          <div className={styles.heat} aria-hidden>
            {Array.from(weights, (weight, index) => <i key={index} style={{
              background: weight >= 0 ? 'var(--color-brand)' : 'var(--color-info)',
              opacity: .13 + Math.min(.87, Math.abs(weight) / 3),
            }} />)}
          </div>
          <div className={styles.note}>训练记录里一格一个数，橙正蓝负，离零越远越亮。拖动训练回放看看。</div>
        </details>
      </section>
    </details>
  </>
}

function FirstSwap({ trained, status, start }: { trained?: Snapshot; status: string; start: () => void }) {
  const [shown, show] = useState(false)
  const [answer, pick] = useState<string>()
  const tail = puzzles[2].moves.slice(1)
  const rows = ([0, 1, 2] as const).map(first => {
    const moves = [first, ...tail]
    return { first, path: track(1, moves), guess: trained && predict(trained.weights, 1, moves).guess }
  })
  return <section className={'lesson-panel ' + styles.lab} data-knowledge-exclude aria-label="盖住第一次交换">
    <div className={styles.header}><b>三张记录，票都从 1 出发</b><small>模型能看全四步</small></div>
    <div className={styles.records}>
      <div>{['第一次', '第二次', '第三次', '第四次', '模型选'].map(label => <small key={label}>{label}</small>)}</div>
      {rows.map(({ first, path, guess }) => <div key={first}>
        <b>{shown ? pairs[first].join('⇄') : '？'}</b>
        {tail.map((swap, i) => <span key={i}>{pairs[swap].join('⇄')}</span>)}
        <strong>{shown && guess ? guess + ' 号' : '—'}</strong>
        {shown && <small className={styles.trail}>实际路线 {path.map((n, i) => <span key={i} style={{ animationDelay: i * 380 + 'ms' }}>
          {i > 0 && ' → '}<strong>{n}</strong>
        </span>)}</small>}
      </div>)}
    </div>
    {!shown && <div role="group" className={styles.row} aria-label="只看剩下的记录，能分清三张吗">
      {['能分清', '分不清'].map(label => <button type="button" key={label} aria-pressed={answer === label}
        onClick={() => pick(label)}>{label}</button>)}
    </div>}
    <div className={styles.note} role="status">{shown ? (trained ?
      '最右列是练过一至三步的模型给出的答案，整卷答对了 ' + trained.test + ' / 243 道。' :
      status === 'error' ? '训练中断，点下方重试。' : '正在本机训练两组模型…') :
      answer ? (answer === '能分清' ? '再仔细看。' : '对。') + '遮起来后，三行一模一样。' : '遮住第一步，还能分清三张吗？'}</div>
    <button type="button" className={styles.primary} onClick={() => {
      if (!trained && status === 'error' && shown) { start(); return }
      if (!shown && !trained && status !== 'running') start()
      show(!shown)
      pick(undefined)
    }}>{shown ? status === 'error' ? '重试训练' : '重新盖住' : '揭开第一步'}</button>
  </section>
}
