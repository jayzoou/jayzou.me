import { createContext, useContext, useState, type ReactNode } from 'react'
import { Playback } from '../../../lab/Playback'
import { useTraining } from '../intuition/useTraining'
import { evaluate, exam, initial, lastRound, portrait, practice, predict, readout } from '../../../../lib/lab/catDoor'
import { Panel, Picture } from './Pictures'
import s from './Learning.module.css'

type Run = { rounds: Float64Array[]; mixed: Float64Array }
const createWorker = () => new Worker(new URL('./training.worker.ts', import.meta.url), { type: 'module' })
const training = createContext<ReturnType<typeof useTraining<Run>> | null>(null)
const start = initial()
const rows = practice(false)
const changedSeat = portrait('阿橘', '蓝', -1, true, -8)
const fresh = exam()
const percent = (p: number) => (p * 100).toFixed(1) + '%'

// The first request trains both editions locally. All three views use the same run.
export function School({ children }: { children: ReactNode }) {
  const run = useTraining<Run>(createWorker)
  return <training.Provider value={run}>{children}</training.Provider>
}

function useRun() {
  const run = useContext(training)
  if (!run) throw new Error('Missing School')
  return run
}

function Progress() {
  const { status, start } = useRun()
  if (status === 'error') return <div role="alert">本机训练没有完成。<button type="button" onClick={start}>重试</button></div>
  if (status === 'running') return <small role="status">正在这台设备上训练两扇猫门…</small>
  return null
}

export function Door() {
  const [swapped, swap] = useState(false)
  const { status, result, start } = useRun()
  const weights = result?.rounds[lastRound]
  return <Panel title="只换坐垫">
    <div className={s.pair} aria-live="polite">
      {['阿橘', '芝麻'].map((name, i) => {
        const index = i === 0 ? 0 : 6
        const otherSeat = i === 0 ? 2 : 4
        const photo = fresh[swapped && weights ? otherSeat : index]
        const before = weights && predict(weights, fresh[index].input).probability
        const now = weights && predict(weights, photo.input).probability
        return <div key={name}>
          <Picture sample={photo} />
          <span>{name}&emsp;{now === undefined ? (i ? '蓝垫' : '红垫') :
            <b data-pass={Number(now >= 0.5) === photo.label}><i className={s.door} data-open={now >= 0.5} />{now >= 0.5 ? '开门' : '关门'}</b>}
          </span>
          {now !== undefined && before !== undefined && <small>{swapped && percent(before) + ' → '}{percent(now)}</small>}
        </div>
      })}
    </div>
    <div className={s.head}>
      <button type="button" className={s.primary} disabled={status === 'running'} onClick={() => {
        if (!result) start()
        swap(!swapped)
      }}>{swapped && weights ? '换回来' : '交换坐垫'}</button>
      <small>{weights ? '给阿橘的概率，满 50% 开门' : '只给阿橘开门，换了呢？'}</small>
    </div>
    <Progress />
  </Panel>
}

function Network({ weights, index }: { weights: Float64Array; index: number }) {
  const { hidden, probability } = predict(weights, rows[index].input)
  return <>
    <div className={s.network}>
      <div><Picture sample={rows[index]} /><small>{index ? '芝麻' : '阿橘'}</small></div>
      <svg viewBox="0 0 180 144" role="img" aria-label={`四个神经元分别读取整张图，B 的输出为 ${hidden[1].toFixed(3)}。四个数一起交给出口`}>
        {Array.from(hidden, (value, i) => {
          const y = 18 + i * 36
          return <g key={i}>
            <path d={'M0 72 L36 ' + y + ' H144 L180 72'} stroke={i === 1 ? 'var(--color-brand)' : 'var(--lab-line)'} fill="none" strokeWidth="2" />
            <rect x="36" y={y - 15} width="108" height="30" rx="15" fill="var(--color-bg)" />
            <text x="90" y={y + 6} fill={i === 1 ? 'var(--color-brand)' : 'currentColor'} fontSize="19" textAnchor="middle">
              {'ABCD'[i]}&emsp;{value.toFixed(3)}
            </text>
          </g>
        })}
      </svg>
      <div><small>猜是阿橘</small><b>{(probability * 100).toFixed(2)}%</b></div>
    </div>
    <div className={s.head}><small>B 算出 {hidden[1].toFixed(3)}</small>
      <small>B 到出口的权重 {weights[readout + 1].toFixed(4)}</small>
    </div>
  </>
}

export function NetworkFigure() {
  return <div className={s.still} data-knowledge-exclude>
    <Network weights={start} index={0} />
  </div>
}

// Show the two sides of the threshold on a scale of half a percentage point.
function CloseUp({ now, previous }: { now: number; previous?: number }) {
  const position = (p: number) => ((p - 0.4975) / 0.005 * 100) + '%'
  return <div className={s.zoom}>
    <div className={s.head}><span>放大蓝垫</span>
      {previous === undefined ? <span>再练一轮，还能进吗？</span> :
        <b data-pass={now >= 0.5}>{(previous * 100).toFixed(2)}% → {(now * 100).toFixed(2)}%</b>}
    </div>
    <div className={s.track} aria-hidden="true">
      {previous !== undefined && <i style={{ left: position(previous) }} />}
      <i style={{ left: position(now) }} />
    </div>
    <div className={s.head}><small>49.75%</small><small>50% 开门</small><small>50.25%</small></div>
  </div>
}

export function Train() {
  const [photo, select] = useState(0)
  const [round, seek] = useState(0)
  const [playing, play] = useState(false)
  const { status, result, start: run } = useRun()
  const weights = result?.rounds[round] ?? start
  const score = evaluate(weights, rows)
  const step = result ? round : 0
  function jump(to: number) {
    if (status === 'idle' || status === 'error') run()
    if (to === 2 || to === 3) play(false)
    seek(Math.min(lastRound, to))
  }
  const original = predict(weights, rows[0].input).probability
  const swapped = predict(weights, changedSeat.input).probability
  return <Panel title="训练猫门">
    <div className={s.head}><strong>{step ? '第 ' + step + ' 轮' : '训练前'}</strong>
      <span>练习 <b>{score.correct} / {rows.length}</b></span>
    </div>
    <div className={s.head}><span>平均损失</span>
      <b>{step === 3 && result && evaluate(result.rounds[2], rows).loss.toFixed(4) + ' → '}{score.loss.toFixed(4)}</b>
    </div>
    <div className={s.head}><small>第一张阿橘</small><small>白线是开门的 50%</small></div>
    <div className={s.compare}>
      {[original, swapped].map((p, i) =>
        <div key={i}>{i ? '蓝垫副本' : '红垫原图'}<span className={s.meter}><i style={{ width: p * 100 + '%' }} /></span>
          {(p * 100).toFixed(2)}%
          <b data-pass={p >= 0.5}><i className={s.door} data-open={p >= 0.5} />{p >= 0.5 ? '开门' : '关门'}</b>
        </div>)}
    </div>
    <div className={s.feedback + ' ' + s.window} aria-live={playing ? 'off' : 'polite'}>
      {(step === 2 || step === 3) && result ? <CloseUp now={swapped}
        previous={step === 3 ? predict(result.rounds[2], changedSeat.input).probability : undefined} /> :
        !step ? '第一张蒙对了。练一轮，给阿橘的概率会涨吗？' : step === 1
          ? '整本多对了 6 张。第一张却从 52.09% 掉到了 51.95%。'
          : '同一只阿橘，换块垫子，差了 ' + ((original - swapped) * 100).toFixed(1) + ' 个百分点。'}
    </div>
    <div className={s.actions}>
      <button className={s.primary} type="button" disabled={status === 'running' || step === lastRound}
        onClick={() => { play(false); jump(step + 1) }}>{step === 2 ? '练第 3 轮' : '练一轮'}</button>
      <button type="button" disabled={status === 'running' || step === 2}
        onClick={() => jump(2)}>{step > 2 ? '回第 2 轮' : '到第 2 轮'}</button>
      <button type="button" disabled={status === 'running' || step === lastRound}
        onClick={() => { play(false); jump(lastRound) }}>到第 40 轮</button>
    </div>
    <Playback label="训练轮次" step={step} last={lastRound} delay={350} seek={jump}
      count={step + ' / ' + lastRound} previous="上一轮" next="下一轮" start="连续训练"
      control={{ playing: playing && status !== 'error', play: on => {
        if (on && !result) jump(1)
        play(on)
      } }} />
    <Progress />
    <details className={s.inside} onToggle={() => play(false)}>
      <summary>看里面的四个神经元</summary>
      <div className={s.actions}>
        <small>只换下图</small>
        {['阿橘', '芝麻'].map((name, i) => <button type="button" key={name} aria-pressed={photo === i}
          onClick={() => { play(false); select(i) }}>{name}</button>)}
      </div>
      <Network weights={weights} index={photo * 12} />
      <small>同一轮换图，B 算出的数会变，线上的权重不动。</small>
    </details>
  </Panel>
}

export function TestDoors() {
  const [mixed, change] = useState(false)
  const [index, select] = useState(2)
  const { result, status, start } = useRun()
  const weights = mixed ? result?.mixed : result?.rounds[lastRound]
  const photo = fresh[index]
  const score = weights && predict(weights, photo.input).probability
  return <Panel title="同一场考试">
    <div className={s.head}><strong>看整张图</strong><small>练 40 轮，再考 8 张新图</small></div>
    <div className={s.actions}>
      {['固定座位', '轮换座位'].map((name, i) => <button key={name} aria-pressed={mixed === !!i} type="button"
        disabled={status === 'running'} onClick={() => { change(!!i); if (!result) start() }}>{name}</button>)}
    </div>
    <div className={s.sheet}>
      {fresh.map((row, i) => {
        const ok = weights && Number(predict(weights, row.input).score >= 0) === row.label
        return <button type="button" key={i} aria-pressed={i === index} data-pass={ok}
          aria-label={`第 ${i + 1} 张，${row.label ? '阿橘' : '芝麻'}，${i % 4 < 2 ? '红' : '蓝'}垫，${i % 2 ? '闭眼' : '睁眼'}${weights ? ok ? '，答对' : '，答错' : ''}`}
          onClick={() => { select(i); if (status === 'idle') start() }}>
          <Picture sample={row} />{weights ? ok ? '✓' : '✗' : i + 1}
        </button>
      })}
    </div>
    <Progress />
    <div aria-live="polite">
      {weights && score !== undefined ? <>
        <div className={s.head}><span>练习 <b>{evaluate(weights, mixed ? practice(true) : rows).correct} / 24</b></span>
          <span>考试 <b>{evaluate(weights, fresh).correct} / 8</b></span>
        </div>
        <small>第 {index + 1} 张是{photo.label ? '阿橘' : '芝麻'}，猫门给阿橘 {percent(score)}，{score >= 0.5 ? '开门' : '关门'}。</small>
      </> : <small>点任意一张考题，在本机训练完整的猫门。</small>}
    </div>
  </Panel>
}
