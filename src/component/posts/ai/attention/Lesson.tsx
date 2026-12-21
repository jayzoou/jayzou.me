import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { clues, cluePosition, initial, nouns, prompt, read, rounds, shorten, words, workbook } from '../../../../lib/lab/attention'
import { lessonMode } from '../../event-loop/lessonMode'
import { Experiment } from '../../js-core/Reading'
import { useTraining } from '../intuition/useTraining'
import s from './Attention.module.css'

const worker = () => new Worker(new URL('./attention.worker.ts', import.meta.url), { type: 'module' })
const training = createContext<ReturnType<typeof useTraining<Float64Array[]>> | null>(null)
const start = initial()
const tests = workbook.filter(row => row.held)

export function Lesson({ children }: { children: ReactNode }) {
  const run = useTraining<Float64Array[]>(worker)
  return <training.Provider value={run}>{children}</training.Provider>
}

function useRun() {
  const run = useContext(training)
  if (!run) throw new Error('Missing Lesson')
  return run
}

function RunButton({ label }: { label: string }) {
  const { status, start } = useRun()
  return <button type="button" className={s.primary} disabled={status === 'running'} onClick={start}>
    {status === 'error' ? '训练没完成，重试' : status === 'running' ? '在本机训练中…' : label}
  </button>
}

export function Lab({ title, action, children, preview }: {
  title: string
  action: string
  children: (w: Float64Array, history: Float64Array[]) => ReactNode
  preview?: ReactNode
}) {
  const { result, status, start } = useRun()
  const reading = useContext(lessonMode) === 'read'
  const panel = useRef<HTMLElement>(null)
  const [open, toggle] = useState(false)
  const expanded = open && !!result
  useLayoutEffect(() => {
    if (!expanded) return
    const el = panel.current
    if (el && (el.getBoundingClientRect().top < 55 || el.getBoundingClientRect().bottom > innerHeight)) {
      el.scrollIntoView({ block: 'center', behavior: 'instant' })
    }
  }, [expanded])
  return <>
    {(!expanded || reading) && preview}
    <Experiment>
      <section ref={panel} className={'lesson-panel ' + s.lab} aria-label={title}>
        <div className={s.row}>
          <strong>{title}</strong>
          <button type="button" className={expanded ? undefined : s.primary} aria-expanded={expanded}
            disabled={status === 'running'} onClick={() => {
              if (!result) start()
              toggle(!expanded)
            }}>
            {expanded ? '收起' : open && status === 'error' ? '重试' : open && status === 'running' ? '本机训练中…' : action}
          </button>
        </div>
        {expanded && children(result[rounds], result)}
      </section>
    </Experiment>
  </>
}

export function Choices({ label, options, index, select }: {
  label: string; options: string[]; index: number; select: (i: number) => void
}) {
  return <div className={s.choices} role="group" aria-label={label}>
    {options.map((name, i) => <button type="button" key={name} aria-pressed={i === index} onClick={() => select(i)}>{name}</button>)}
  </div>
}

export function Percent({ x }: { x: number }) {
  return x > 0 && x < 0.00005 ? '＜0.01%' : (100 * x).toFixed(2) + '%'
}

export function Pair({ vector }: { vector: Float64Array }) {
  return <span className={s.pair}>{Array.from(vector, (n, i) => <span key={i}>{n.toFixed(3)}</span>)}</span>
}

export function Score({ w, cut = 0 }: { w: Float64Array; cut?: number }) {
  const correct = tests.filter(row => read(w, shorten(row.ids, cut)).winner === row.target).length
  return <span>{cut === 3 ? '按原答案算' : '新题答对'} <b>{correct} / {tests.length}</b></span>
}

function Answers({ w, reverse = false, cut = 0 }: { w: Float64Array; reverse?: boolean; cut?: number }) {
  const rows = clues.map((_, i) => shorten(prompt(i, 0, 0, reverse), cut))
  const prefix = rows[0].slice(0, cut === 2 ? 2 : cut === 3 ? -2 : -3)
  return <div className={s.paper} aria-live="polite">
    <span>{prefix.map(i => words[i]).join(cut === 2 ? '　' : '')}</span>
    {(cut === 3 ? ['两题'] : clues).map((clue, i) => {
      const { probabilities, winner } = read(w, rows[i])
      return <div key={clue} className={s.guess}>
        <span>{clue}</span><span>说的是</span><b>{nouns[winner]}</b>
        <span><Percent x={probabilities[winner]} /></span>
      </div>
    })}
  </div>
}

function Readout({ w, reverse }: { w: Float64Array; reverse: boolean }) {
  const [clue, change] = useState(0)
  const ids = prompt(clue, 0, 0, reverse)
  const { first, winner, answer, probabilities } = read(w, ids)
  return <details className={s.detail}>
    <summary>从词块编号到答案</summary>
    <Choices label="换一个词块" options={clues} index={clue} select={change} />
    <small>每块下面是查表用的号码。先看哪一块变了，再看最后选中了谁。</small>
    <div className={s.paper} aria-live="polite">
      <div className={s.pieces}>
        {ids.map((id, i) => <span key={i} data-clue={i === cluePosition}>{words[id]}<small>{id}</small></span>)}
      </div>
      <div className={s.row}>第一层 · {clues[clue]} 收到<Pair vector={first[cluePosition].message} /></div>
      <div className={s.row}>第二层 · 首选{nouns[winner]}<span>{answer.message[winner].toFixed(2)} 分</span></div>
      <div className={s.row}>选中 {winner} 号<b>{nouns[winner]} · <Percent x={probabilities[winner]} /></b></div>
    </div>
  </details>
}

export function Quiz() {
  const { result } = useRun()
  const [before, rewind] = useState(false)
  const [reverse, swap] = useState(false)
  const w = result && !before ? result[rounds] : start
  return <Experiment>
    <section className={'lesson-panel ' + s.lab} aria-label="考两道新题">
      <div className={s.row}>
        <strong>{result && !before ? '第 60 轮' : '训练前'}</strong>
        <Score w={w} />
      </div>
      <Answers w={w} reverse={reverse} />
      {result ? <div className={s.choices}>
        <button type="button" onClick={() => rewind(!before)}>{before ? '看第 60 轮' : '看训练前'}</button>
        <button type="button" onClick={() => swap(!reverse)}>{reverse ? '换回原句' : '把冰箱放到鱼前面'}</button>
      </div> : <RunButton label="在本机练 60 轮" />}
      <Readout w={w} reverse={reverse} />
      <small>百分数是模型给首选的概率。{result ? '往下都用练完的模型。' : '全篇只用练一次。'}</small>
    </section>
  </Experiment>
}

export function Retest() {
  const [cut, choose] = useState(0)
  const notes = ['先删「它」。还能答对几道？', '一道没错。再把「阿橘」「发现」也去掉呢？',
    '两个名词，一条线索，再加「说的是」。这就够了。', '现在两道题一模一样，却要填不同的答案。换你来，能分清吗？']
  return <Lab title="原卷再考一次" action="试着删词">{w => <>
    <div className={s.row} aria-live="polite"><strong>不重新练</strong><Score w={w} cut={cut} /></div>
    <Choices label="从原句删掉什么" options={['原句', '删掉「它」', '只留四块', '只删线索']} index={cut} select={choose} />
    <Answers w={w} cut={cut} />
    <small>{notes[cut]}</small>
  </>}</Lab>
}
