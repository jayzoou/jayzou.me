import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTraining } from '../posts/ai/intuition/useTraining'
import { Picture } from '../posts/ai/learning/Pictures'
import { evaluate, exam, initial, lastRound, practice } from '../../lib/lab/catDoor'
import s from './Inside.module.css'

type Run = { rounds: Float64Array[]; mixed: Float64Array }
const createWorker = () => new Worker(new URL('../posts/ai/learning/training.worker.ts', import.meta.url), { type: 'module' })
const exercises = practice(false)
const tests = exam()
const untrained = initial()

export default function Training() {
  const { status, start, result } = useTraining<Run>(createWorker)
  const [round, seek] = useState(lastRound)
  const [mixed, change] = useState(false)
  const weights = result ? mixed ? result.mixed : result.rounds[round] : untrained
  const score = evaluate(weights, mixed ? practice(true) : exercises)
  return <>
    <div><h2>在浏览器里训练猫门</h2>
      <p>让猫门只给阿橘开门。点训练后，Web Worker 在这台设备上用 24 张像素画训练两版小网络。拖动轮次，回看每轮保存的权重。</p>
      <p>第一版的阿橘总坐红垫。它能做对练习，却可能认错换了垫子的猫。切到混合坐垫，看看陌生照片的成绩。</p>
      <div className={s.links}><Link to="?part=worker&item=training#parts">查看实现 ↘</Link><Link to="/posts/ai/how-ai-learns/#heading-6">去给阿橘换坐垫 →</Link></div>
    </div>
    <div className={s.console}>
      <div className={s.kittens}><Picture sample={tests[0]}/><Picture sample={tests[2]}/>
        <div>第 {result ? mixed ? lastRound : round : 0} 轮<small>平均损失 {score.loss.toFixed(4)}</small></div>
      </div>
      <p role="status">练习 {score.correct} / {exercises.length} · 陌生照片 {evaluate(weights, tests).correct} / {tests.length}</p>
      {result ? <>
        <input type="range" aria-label="训练轮次" min="0" max={lastRound} value={mixed ? lastRound : round} disabled={mixed}
          onChange={event => seek(event.target.valueAsNumber)}/>
        <div className={s.options}>{['固定坐垫', '混合坐垫 · 最后一轮'].map((name, i) =>
          <button type="button" key={name} aria-pressed={mixed === !!i} onClick={() => change(!!i)}>{name}</button>)}</div>
      </> : <button type="button" className={s.fire} onClick={start} disabled={status === 'running'}>
        {status === 'error' ? '训练失败，重试' : status === 'running' ? '训练中…' : '在本机训练'}</button>}
    </div>
  </>
}
