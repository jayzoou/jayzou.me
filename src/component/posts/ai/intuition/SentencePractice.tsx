import { createContext, useContext, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { generate, percent, probeClue, sentence, vocabulary } from '../../../../lib/lab/continuation'
import { Playback } from '../../../lab/Playback'
import { Experiment } from '../../js-core/Reading'
import { useTraining } from './useTraining'
import s from './Intuition.module.css'
import c from './Generation.module.css'

const train = () => new Worker(new URL('./continuation.worker.ts', import.meta.url), { type: 'module' })
const Practice = createContext<ReturnType<typeof useTraining<Float64Array[]>> | null>(null)

export function SentencePractice({ children }: { children: ReactNode }) {
  const training = useTraining<Float64Array[]>(train)
  return <Practice.Provider value={training}>{children}</Practice.Provider>
}

// Each part has its own entry point so a reader can skip ahead without moving
// the other panels. Only the first click trains the network.
export function SentencePanel({ title, label, action, intro, children }: {
  title: string; label: string; action: string; intro: ReactNode; children: (rounds: Float64Array[]) => ReactNode
}) {
  const training = useContext(Practice)
  const [open, show] = useState(false)
  const panel = useRef<HTMLElement>(null)
  const ready = open && training?.result
  useLayoutEffect(() => {
    if (!ready || !panel.current) return
    const bounds = panel.current.getBoundingClientRect()
    if (bounds.top < innerHeight && bounds.bottom > innerHeight && bounds.top > 60) {
      panel.current.scrollIntoView({ block: 'start', behavior: 'instant' })
    }
  }, [ready])
  if (!training) throw new Error('SentencePanel requires SentencePractice')
  const { status, start } = training
  return <Experiment>
    <section ref={panel} aria-label={label} className={'lesson-panel ' + s.lab + ' ' + c.panel}>
      <div className={s.header}><b>{title}</b><small>本机训练 · 44 句</small></div>
      {ready ? children(ready) : <>
        {intro}
        <button className={s.primary} type="button" disabled={status === 'running'}
          onClick={() => { show(true); if (!training.result) start() }}>
          {status === 'running' ? '正在训练…' : status === 'error' ? '重新训练' : action}
        </button>
        {status === 'error' && <div role="status">训练中断。可以重试，也可以直接读下文。</div>}
      </>}
    </section>
  </Experiment>
}

const milestones = [2, 10, 14, 60]
const opening = sentence(false, false)
const recipient = vocabulary.indexOf(opening[4])

function LearningCurve({ rounds }: { rounds: Float64Array[] }) {
  const [step, seek] = useState(2)
  const [playing, play] = useState(false)
  const frames = useMemo(() => rounds.map(weights => {
    const trace = generate(weights, opening)
    return { words: trace.map(f => f.word), attention: trace[0].attention[4], probability: trace[0].probabilities[recipient] }
  }), [rounds])
  const last = frames.length - 1
  const { words, attention, probability } = frames[step]
  const lines = [
    { key: 'attention', name: '从「芝麻」取信息的份额', value: attention },
    { key: 'probability', name: '下一块写「芝麻」的概率', value: probability },
  ] as const
  const x = (t: number) => 6 + t / last * 288
  const y = (v: number) => 93 - 86 * v
  const hint = !step ? '还没练过。读得通吗？' : words[0] !== opening[4] ? '谁接的？接了什么？再看第 10 轮。'
    : words[3] !== opening[2] ? '名字对了。再看第 14 轮，猫手里拿的东西对了吗？' : step === last ? '没练过这句。回头看看第 2、10、14 轮。'
      : '已经接对了。继续练，分给「芝麻」的概率还会变吗？'
  return <>
    <div className={c.example}>
      <span>阿橘把电影票递给芝麻，</span>
      <strong aria-live="polite">{words.join('')}</strong>
    </div>
    <div className={s.header}><b>第 {step} 轮</b><small>第一块写「芝麻」的概率 {percent(probability)}</small></div>
    <div className={c.hint} role="status">{hint}</div>
    <div className={c.stops} role="group" aria-label="跳到训练轮次">
      {milestones.map(n => <button key={n} type="button" aria-pressed={step === n}
        onClick={() => { play(false); seek(n) }}>第 {n} 轮</button>)}
    </div>
    <Playback label="接句子训练" step={step} last={last} seek={seek} control={{ playing, play }} delay={340} count={step + ' / ' + last} />
    <details className={s.more}>
      <summary>对照取信息的分量和写名字的概率</summary>
      只看逗号后第一个空。蓝线看第 5 块占了多大分量，橙线看「芝麻」分到了多少概率。
      <div className={c.example}>阿橘｜把｜电影票｜递给｜芝麻｜，</div>
    <div className={c.legend}>
      {lines.map(line => <div key={line.key}><span>{line.name}</span><b>{percent(line.value)}</b></div>)}
    </div>
    <svg className={c.curve} viewBox="0 0 300 100" role="img" aria-label="两条线分别记录每轮的取信息权重和写出芝麻的概率，纵向从零到百分之百">
      {[0, .5, 1].map(v => <path key={v} d={'M6 ' + y(v) + ' h288'} stroke="var(--lab-line)" strokeDasharray={v === .5 ? '3 3' : undefined}/>)}
      <path d={'M' + x(step) + ' 4v92'} stroke="var(--color-text)" strokeDasharray="2 2" />
      {lines.map(({ key, value }) => <g key={key}>
        <polyline points={frames.map((f, i) => x(i) + ',' + y(f[key])).join(' ')} stroke="currentColor" fill="none" strokeWidth="2" />
        <circle cx={x(step)} cy={y(value)} r="4" stroke="var(--color-bg)" fill="currentColor"/>
      </g>)}
    </svg>
    </details>
  </>
}

export function Learning() {
  return <SentencePanel label="看接句子的模型练习" title="它什么时候能写对？" action="训练，先看第 2 轮" intro={
    <div className={c.example}>阿橘把电影票递给芝麻，<strong>＿＿接过了＿＿。</strong>
      <small>两个空都猜猜。机器要自己写出逗号后的全部内容。</small></div>
  }>{rounds => <LearningCurve rounds={rounds} />}</SentencePanel>
}

function Mask({ weights }: { weights: Float64Array }) {
  const [task, select] = useState<'name' | 'item'>('name')
  const [mask, hide] = useState<number>()
  const base = useMemo(() => probeClue(weights, task), [weights, task])
  const test = useMemo(() => mask === undefined ? base : probeClue(weights, task, mask), [base, weights, task, mask])
  const covered = mask === undefined ? undefined : test.prefix[mask]
  return <>
    <div className={s.tabs} role="group" aria-label="选择要预测的空">
      <button type="button" aria-pressed={task === 'name'} onClick={() => select('name')}>猜谁接的</button>
      <button type="button" aria-pressed={task === 'item'} onClick={() => select('item')}>猜接了什么</button>
    </div>
    <div className={c.mask} role="group" aria-label="点一个词挡住它">
      {test.prefix.map((part, i) => [0, 2, 4].includes(i)
        ? <button type="button" key={i} aria-pressed={i === mask} aria-label={'遮住' + part}
            onClick={() => hide(i === mask ? undefined : i)}>{part}</button>
        : <span key={i}>{part}</span>)}<b>＿</b>
    </div>
    <div className={s.note}>点带框的词遮住它，再点一次放开。换个空，遮挡位置保留。</div>
    <div className={c.comparison} aria-live="polite">
      <span/><small>原样</small><small>{covered ? '挡住' + covered : '还没挡'}</small>
      <span>模型选</span><span>{base.word}</span><b>{covered ? test.word : '？'}</b>
      <span>「{test.target}」概率</span><span>{percent(base.probability)}</span><b>{covered ? percent(test.probability) : '—'}</b>
      <span>{base.total} 句答对</span><span>{base.correct} 句</span><b>{covered ? test.correct + ' 句' : '—'}</b>
    </div>
    <div className={c.hint} role="status">
      {!covered ? (task === 'name' ? '先挡住电影票，再换成遮住芝麻。哪一次会改名字？' : '这次挡住电影票。名字还在，有帮助吗？') :
        test.correct === base.correct ? (task === 'name' && mask === 2 ? '名字还对。换成遮住芝麻，看看有几句能答对。' : '拿走这条线索，答对的句数没变。') :
        test.word === test.target ? '这句仍然猜对了。看最后一行，换成别的交接呢？' :
          '这次选了「' + test.word + '」。再点一次放开，看看答案能不能回来。'}
    </div>
    <div className={s.note}>只挡这一次取信息，不删词，不挪位置。两道题都给正确的前文。48 句包括 44 句练习和 4 句新题。</div>
  </>
}

export function Occlusion() {
  return <SentencePanel label="挡住线索再预测" title="哪块信息用得上？" action="试着挡住一个词"
    intro={<div className={c.example}>阿橘把电影票递给芝麻，<strong>谁接过了什么？</strong><small>用第 60 轮的模型。只改它这一次能读到的线索。</small></div>}>
    {rounds => <Mask weights={rounds[rounds.length - 1]} />}
  </SentencePanel>
}
