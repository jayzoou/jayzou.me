import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, Check, Clock3, X } from 'lucide-react'
import { ragNodes, ragPath } from '../../../shared/ai/rag'
import { question } from '../../../shared/ai/ragLab'
import { baseline, blindCases, blindSummary, diagnoses, feedback, grade, inspect, mistakes, newCases, shifted, submitRound,
  type Diagnosis, type Picked, type PracticeItem, type Round } from '../../../shared/ai/ragPractice'
import { diagnosisGoal, type Study } from '../../../shared/ai/study'
import type { useDiagnosisProgress } from '../../lib/ai/useStudy'
import type { useReadingIndex } from '../../lib/ai/readingIndex'
import { blindPathFor, learningLinks } from '../../../shared/ai/learningLinks'
import { useLearnOrigin } from '../../lib/useLearnOrigin'
import s from './RagPractice.module.css'

type Props = {
  plan: Study
  completion: ReturnType<typeof useDiagnosisProgress>
  index: ReturnType<typeof useReadingIndex>
  close: () => void
  suggest: (text: string) => void
}

const kinds = Object.keys(diagnoses) as Diagnosis[]
const background = { missing: 'coverage', shifted: 'number', value: 'check', supported: 'check' }
const followups = {
  missing: 'RAG 候选里没有周日原文，为什么只改引用编号还不够？',
  shifted: 'RAG 引用编号能打开，为什么还可能指错原文？',
  value: 'RAG 的引用指向正确原文，怎样核对回答里的时间？',
  supported: 'RAG 怎么判断原文有没有支持回答中的每个条件？',
}

function Original({ kind, index }: { kind: Diagnosis; index: Props['index'] }) {
  const node = ragNodes.find(n => n.id === background[kind])!
  return <div className={s.quote}>
    <q>{node.plain}</q>
    {index?.anchors[ragPath]?.includes(node.anchor)
      ? <a href={ragPath + '#' + node.anchor} target="_blank" rel="noreferrer">读原段 · {node.label} ↗</a>
      : <small>《RAG · 检索增强生成》 · {node.label}</small>}
  </div>
}

function DiagnosisChoices({ value, choose }: { value?: Diagnosis; choose: (value: Diagnosis) => void }) {
  return <div className={s.options} role="group" aria-label="判断结果">
    {kinds.map(kind => <button type="button" key={kind} aria-pressed={kind === value}
      onClick={() => choose(kind)}>{diagnoses[kind]}</button>)}
  </div>
}

function Evidence({ item, pick, selected, highlight }: {
  item: PracticeItem; pick?: (n: number) => void; selected?: number; highlight?: boolean
}) {
  const { answer, hits } = item
  return <div className={s.evidence}>
    <div className={s.answer}><span>{question}</span><strong>{answer}</strong></div>
    <small>{pick ? '哪条候选能核实周日的闭馆时间？' : '本轮候选'} · K = {hits.length}</small>
    <div className={s.hits} role="group" aria-label="候选原文">
      {hits.map(hit => {
        const row = <><b>[{hit.n}]</b><span>{hit.content}</span></>
        return pick ? <button type="button" key={hit.n} aria-pressed={selected === hit.n} onClick={() => pick(hit.n)}>{row}</button>
          : <div key={hit.n} data-active={highlight && hit.n === 1}>{row}{highlight && hit.n === 1 && <em>← 引用</em>}</div>
      })}
      {pick && <button type="button" aria-pressed={selected === -1} onClick={() => pick(-1)}>没有周日原文</button>}
    </div>
  </div>
}

function ChoiceForm({ item, submit, blind }: { item: PracticeItem; submit: (answer: Picked) => void; blind?: boolean }) {
  const [evidence, select] = useState<number>()
  const [kind, choose] = useState<Diagnosis>()
  return <>
    <Evidence item={item} pick={select} selected={evidence} />
    <p>先选依据，再判断这条回答。</p>
    <DiagnosisChoices value={kind} choose={choose} />
    <button type="button" className={s.primary} disabled={evidence === undefined || !kind}
      onClick={() => { if (evidence !== undefined && kind) submit({ evidence, kind }) }}>
      {blind ? '提交并继续' : '提交判断和依据'}</button>
  </>
}

function Transfer({ row, submit, index }: {
  row: Round; submit: (answer: Picked) => void; index: Props['index']
}) {
  const [retry, setRetry] = useState<Picked | null>()
  const { first, values } = row
  const item = inspect(values)
  if (!first || retry === null) return <>
    {retry === null && <small>重试只作练习，首次成绩和题序不变。</small>}
    <ChoiceForm item={item} submit={first ? setRetry : submit} />
    {first && <button type="button" onClick={() => setRetry(undefined)}>返回首次作答</button>}
  </>
  const record = retry ?? first
  const { mistake, hint } = feedback(item, record)
  return <>
    <Evidence item={item} highlight />
    <div className={s.result} role="status" data-success={!mistake}>
      <strong>{retry ? '重试 · ' : ''}{mistake ? '再核对一下' : hint} · {diagnoses[item.kind]}</strong>
      <p>你的选择是「{diagnoses[record.kind]}」，依据是{record.evidence === -1 ? '没有周日原文' : '[' + record.evidence + ']'}。</p>
      {mistake && <p className={s.hint}>{hint}</p>}
      <p>{item.reason}</p>
      {mistake && <Original kind={item.kind} index={index} />}
    </div>
    {retry && <small>首次作答仍按原结果计分。</small>}
    <button type="button" onClick={() => setRetry(null)}>重试本题</button>
    {retry && <button type="button" onClick={() => setRetry(undefined)}>查看首次作答</button>}
  </>
}

function BlindCheck({ rounds, elapsed, adaptive }: { rounds: Round[]; elapsed: number; adaptive: boolean }) {
  const [start] = useState(() => performance.now())
  const [seconds, setSeconds] = useState(0)
  const [picks, setPicks] = useState<(Picked | undefined)[]>([])
  const heading = useRef<HTMLHeadingElement>(null)
  const index = picks.length
  const item = blindCases[index]
  useLayoutEffect(() => {
    heading.current?.focus({ preventScroll: true })
    heading.current?.closest('dialog')?.scrollTo(0, 0)
  }, [index])
  function submit(pick?: Picked) {
    if (index === blindCases.length - 1) setSeconds(Math.floor((performance.now() - start) / 1000))
    setPicks([...picks, pick])
  }
  const summary = blindSummary(rounds, picks)
  return <>
    <h2 tabIndex={-1} ref={heading}>{item ? '闭卷核对 · 第 ' + (index + 1) + ' / ' + blindCases.length + ' 题' : '闭卷结果'}</h2>
    {item ? <>
      <small>只看本题候选，全部提交后再看解析。跳过后不回补。</small>
      <ChoiceForm key={index} item={item} submit={submit} blind />
      <button type="button" onClick={() => submit()}>跳过本题</button>
    </> : <>
      <div className={s.score} role="status"><strong>判断和依据都对 {summary.correct} / {blindCases.length}</strong>
        <span>同类错误再次出现 {summary.repeated} 题</span></div>
      <small>{adaptive ? '按错因练习' : '固定题序'} · 练习 {elapsed} 秒 · 闭卷 {seconds} 秒 · 跳过 {summary.skipped} 题</small>
      <p>按首次提交的错误类型核对，跳过不算错误。退出后清除本次结果。</p>
      {blindCases.map((row, i) => <details key={i} className={s.detail}>
        <summary>第 {i + 1} 题 · {summary.rows[i]}</summary>
        <Evidence item={row} highlight />
        <strong>{diagnoses[row.kind]}</strong><p>{row.reason}</p>
      </details>)}
    </>}
  </>
}

export default function RagPractice({ plan, completion, index, close, suggest }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const learnOrigin = useLearnOrigin()
  const heading = useRef<HTMLHeadingElement>(null)
  const [minutes, setMinutes] = useState(plan.minutes < 10 ? 5 : 10)
  const [level, setLevel] = useState(plan.level)
  const [start, setStart] = useState<number>()
  const [elapsed, setElapsed] = useState(0)
  const [warm, setWarm] = useState<number>()
  const [prediction, predict] = useState<Diagnosis>()
  const [locked, lock] = useState(false)
  const [swapped, swap] = useState(false)
  const [ran, run] = useState(false)
  const [located, locate] = useState<number>()
  const [adaptive, setAdaptive] = useState(false)
  const [blind, setBlind] = useState(false)
  const [session, setSession] = useState<Round[]>()
  const tests: Round[] = session ?? newCases(minutes, prediction).map(values => ({ values }))
  const names = ['原句', '预测', '实验', ...tests.map((_, i) => '题 ' + (i + 1)), '回顾']
  const [step, setStep] = useState(-1)
  const last = names.length - 1
  const transfer = tests[step - 3]
  const answered = tests.filter(row => row.first).length
  const correct = tests.filter(row => row.first && grade(row.values, row.first)).length
  const focus = tests.find(row => row.first && !grade(row.values, row.first)) ?? tests[0]
  const locateFirst = prediction === 'missing' && located !== inspect(shifted).evidence
  const lab = swapped ? shifted : baseline
  const result = inspect(lab)

  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  useLayoutEffect(() => {
    heading.current?.focus({ preventScroll: true })
    dialog.current?.scrollTo(0, 0)
  }, [step])
  function go(to: number) {
    if (to >= 2) {
      lock(true)
      setSession(tests.map((row, i) => i === to - 3 ? { ...row, seen: true } : row))
    }
    if (to === last && start !== undefined) {
      setElapsed(Math.floor((performance.now() - start) / 1000))
      if (answered === tests.length) setStart(undefined)
    }
    setStep(to)
  }
  function exit(draft?: string) {
    dialog.current?.close()
    close()
    if (draft) suggest(draft)
  }
  const ready = step === 0 ? warm === inspect(baseline).evidence : step === 1 ? !!prediction
    : step === 2 ? ran && !locateFirst : !!transfer?.first
  const titles = ['先把编号对回原文', '编号从 0 开始，会怎样？', '只改编号，回答保持不变']
  return createPortal(<dialog ref={dialog} aria-label="RAG 短练习" className={s.dialog}
    onCancel={e => { e.preventDefault(); exit() }} onKeyDown={e => { if (e.key === 'Escape') e.stopPropagation() }}>
    <header className={s.top}>
      <span>阿橘 · RAG 短练习</span>
      <button type="button" onClick={() => exit()}>退出练习 <X size={15} aria-hidden /></button>
    </header>
    {blind ? <BlindCheck rounds={tests} elapsed={elapsed} adaptive={adaptive} /> : <>
    {step >= 0 && <nav aria-label="练习步骤" className={s.steps}>
      {names.map((name, i) => <button key={name} type="button" aria-current={step === i ? 'step' : undefined}
        onClick={() => go(i)}>{name}</button>)}
    </nav>}
    <h2 ref={heading} tabIndex={-1}>{step < 0 ? '图书馆 · 找出第一处错误'
      : step === last ? '这次分清了吗？' : titles[step] ?? '换一组资料，独立判断'}</h2>
    {step < 0 && <>
      <p>{diagnosisGoal}</p>
      <h3>预计用时</h3>
      <div role="group" aria-label="预计用时" className={s.options}>
        {[5, 10].map(n => <button type="button" key={n} aria-pressed={minutes === n} onClick={() => { setMinutes(n); if (n < 10) setAdaptive(false) }}>
          {n} 分钟 · {n === 5 ? '1' : '3'} 道新题</button>)}
      </div>
      {minutes === 10 && <>
        <h3>下一题怎么选</h3>
        <div role="group" aria-label="题序" className={s.options}>
          <button type="button" aria-pressed={!adaptive} onClick={() => setAdaptive(false)}>固定题序</button>
          <button type="button" aria-pressed={adaptive} onClick={() => setAdaptive(true)}>按错因练习</button>
        </div>
        <small>{adaptive ? '首次答错后，下一题只改一个条件。已打开的题目不会变。' : '按预测确定三道题，后续答错也不换题。'}</small>
      </>}
      <h3>当前基础</h3>
      <div role="group" aria-label="当前基础" className={s.options}>
        <button type="button" aria-pressed={level === 'beginner'} onClick={() => setLevel('beginner')}>零基础</button>
        <button type="button" aria-pressed={level === 'familiar'} onClick={() => setLevel('familiar')}>熟悉流程</button>
      </div>
      <div className={s.path}>{level === 'beginner' && '读一句原文 → '}预测 → 改编号 → 换题验证</div>
      <small>本地模拟，时间为估算。可跳步或退出，退出后不保留答案。不会加入阅读路线。</small>
      <footer><button className={s.primary} type="button" onClick={() => {
        setStart(performance.now()); go(level === 'beginner' ? 0 : 1)
      }}>{level === 'beginner' ? '从原句开始' : '直接预测'} <ArrowRight size={16} aria-hidden /></button></footer>
    </>}
    {step === 0 && <>
      <Original kind="shifted" index={index} />
      <p>点出能核实回答的那条原文。</p>
      <Evidence item={inspect(baseline)} pick={setWarm} selected={warm} />
      {warm !== undefined && <p role="status">{warm === inspect(baseline).evidence
        ? '对了，[1] 的星期和闭馆时间都吻合。' : '找一找写着「周日」的那条。'}</p>}
    </>}
    {step === 1 && <>
      <Evidence item={inspect(baseline)} />
      <p>下一步把第一条改成 [0]，第二条改成 [1]。回答仍然引用 [1]，你预计会发生什么？</p>
      {locked ? <strong>{prediction ? '你的预测 · ' + diagnoses[prediction] : '这次已跳过预测'}</strong>
        : <DiagnosisChoices value={prediction} choose={predict} />}
    </>}
    {step === 2 && <>
      <p>{prediction ? '你的预测 · ' + diagnoses[prediction] : '对比两次结果，观察 [1] 指向哪一天。'}</p>
      <Evidence item={result} pick={ran && locateFirst ? locate : undefined} selected={located} highlight={ran} />
      {ran && locateFirst ? <div className={s.result} role="status">
        <strong>先找一找，周日原文还在吗？</strong>
        {located !== undefined && <p>看日期，不要只看 [1]。候选里面还有写着「周日」的一行。</p>}
      </div> : <>
        <button type="button" className={s.action} onClick={() => { swap(!swapped); run(true) }}>
          {swapped ? '改回从 1 编号' : '改成从 0 编号'}</button>
        {ran && <div className={s.result} role="status">
          <strong>{diagnoses[result.kind]}</strong><p>{result.reason}</p>
          {swapped && prediction === 'shifted' && <p>预测正确。换一组候选，再独立判断一次。</p>}
        </div>}
      </>}
    </>}
    {transfer && <>
      {transfer.change && <p className={s.change}>和上一题相比，只改了{transfer.change}。</p>}
      <Transfer key={step} row={transfer} index={index}
        submit={picked => setSession(prev => submitRound(prev ?? tests, step - 3, picked, adaptive))} />
    </>}
    {step === last && <>
      <div className={s.score} role="status">
        <strong>新题答对 {correct} / {tests.length} · 含依据</strong>
        <span><Clock3 size={15} aria-hidden /> {Math.floor(elapsed / 60)} 分 {elapsed % 60} 秒</span>
      </div>
      <small>只计每题首次提交。已答 {answered} 题，跳过 {tests.length - answered} 题。</small>
      <div className={s.review}>{tests.map(({ first: pick, values }, i) => {
        const mistake = pick && feedback(inspect(values), pick).mistake
        return <button type="button" key={i} onClick={() => go(i + 3)}>
          新题 {i + 1} · {pick ? (mistake ? '核对错因 · ' + mistakes[mistake] : '正确 · ' + diagnoses[inspect(values).kind]) : '未作答'}
          <ArrowRight size={15} aria-hidden /></button>
      })}</div>
      <p>先找周日原文，再追踪 [1]，最后逐字对照闭馆时间。</p>
      {completion.progress ? <div className={s.saved}><Check size={16} aria-hidden />已确认完成过这项练习
        <button type="button" onClick={() => completion.save()}>撤销完成</button></div>
        : answered === tests.length && <button type="button" className={s.primary} onClick={() => completion.save(true)}>确认完成练习</button>}
      <small>{completion.volatile ? '完成标记仅在本次浏览有效，刷新后消失。' : '确认后只在本机记一项完成标记，不保存作答或用时。'}</small>
      {answered === tests.length && <>
        <button type="button" className={s.action} onClick={() => setBlind(true)}>收起材料，做 5 道闭卷题</button>
        <small>另计用时，开始后不回看。闭卷结果只在本次显示。</small>
      </>}
      <div className={s.more}>
        {focus && <button type="button" onClick={() => exit(followups[inspect(focus.values).kind])}>结束并把追问填入草稿</button>}
        {learnOrigin && <a href={learnOrigin + blindPathFor(learningLinks.diagnosis.question)}
          target="_blank" rel="noreferrer">去学习站做闭卷练习 ↗</a>}
      </div>
    </>}
    {step >= 0 && <footer>
      {step === last ? <button type="button" onClick={() => exit()}>结束练习</button> : <>
        {!ready && <button type="button" onClick={() => go(step + 1)}>跳过这步</button>}
        {ready && step > 0 && <button type="button" onClick={() => go(step - 1)}>上一步</button>}
        {(ready || step <= 1) && <button type="button" className={s.primary} disabled={!ready} onClick={() => go(step + 1)}>
          {step === 1 ? '验证预测' : step + 1 === last ? '查看结果' : '下一步'} <ArrowRight size={16} aria-hidden />
        </button>}
      </>}
    </footer>}
    </>}
  </dialog>, document.body)
}
