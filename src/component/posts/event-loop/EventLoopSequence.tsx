import { useEffect, useRef, useState } from 'react'
import { eventLoopExercises } from '../../../../shared/ai/eventLoopLesson'
import EventLoopHelp from './EventLoopHelp'
import { runSequence, sequenceSteps } from './sequence'

const arrows = (value: string) => value.split('').join(' → ') || '空'

export default function EventLoopSequence({ nested = false }: { nested?: boolean }) {
  const exercise = nested ? 'nested' : 'order'
  const steps = sequenceSteps(nested)
  const expected = steps[steps.length - 1].output
  const [guess, setGuess] = useState('')
  const [checked, setChecked] = useState(false)
  const [step, setStep] = useState(0)
  const [actual, setActual] = useState('')
  const [running, setRunning] = useState(false)
  const cancel = useRef<() => void>(undefined)
  const runId = useRef(0)
  const snapshot = steps[step]
  const wrong = [...guess].findIndex((letter, index) => letter !== expected[index])
  const hint = wrong < 2 ? eventLoopExercises.order.hint
    : guess[wrong] === 'E' ? 'E 属于后续任务。先检查还有哪些微任务在等。'
    : eventLoopExercises[exercise].hint

  const stop = () => { ++runId.current; cancel.current?.() }
  useEffect(() => () => { ++runId.current; cancel.current?.() }, [])

  const run = () => {
    stop()
    const id = runId.current
    setActual('')
    setRunning(true)
    cancel.current = runSequence(nested, letter => {
      if (id !== runId.current) return
      setActual(value => value + letter)
      if (letter === 'E') { setStep(steps.length - 1); setRunning(false) }
    })
  }

  return <section className="lesson-panel" aria-label={nested ? '推演题二' : '推演题一'}>
    <p>依次选择字母，预测日志顺序。</p>
    <div className="lesson-controls" role="group" aria-label="选择输出">
      {[...expected].sort().map(letter => <button type="button" key={letter} aria-disabled={guess.includes(letter)}
        onClick={() => {
          if (guess.includes(letter)) return
          setGuess(value => value + letter)
          setChecked(false)
        }}>{letter}</button>)}
      <button type="button" disabled={!guess} onClick={() => { setGuess(value => value.slice(0, -1)); setChecked(false) }}>撤回一步</button>
      <button type="button" disabled={guess.length !== expected.length} onClick={() => setChecked(true)}>检查预测</button>
    </div>
    <p role="status">你的预测：{arrows(guess)}{checked && (wrong < 0 ? '。顺序正确。' : `。从第 ${wrong + 1} 项重新想一想。${hint}`)}</p>
    <dl className="lesson-trace" aria-label="逐步推演">
      <div><dt>当前步骤</dt><dd aria-live="polite">{snapshot.current}</dd></div>
      <div><dt>微任务队列</dt><dd>{arrows(snapshot.microtasks)}</dd></div>
      <div><dt>定时器</dt><dd>{snapshot.timer}</dd></div>
      <div><dt>推演输出</dt><dd>{arrows(snapshot.output)}</dd></div>
    </dl>
    <div className="lesson-controls">
      <button type="button" disabled={step === steps.length - 1} onClick={() => setStep(value => value + 1)}>下一步</button>
      <button type="button" disabled={running} onClick={run}>运行到结束</button>
      <button type="button" onClick={() => {
        stop()
        setGuess('')
        setChecked(false)
        setStep(0)
        setActual('')
        setRunning(false)
      }}>重置</button>
    </div>
    <p role="status">真实运行输出：{actual ? arrows(actual) : '等待运行'}</p>
    <EventLoopHelp exercise={exercise} prediction={guess && arrows(guess)} />
  </section>
}
