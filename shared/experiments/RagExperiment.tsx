import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { defaults, replay, type Experiment } from '../ai/ragLab'

type Props = {
  mode: 'retrieve' | 'generate' | 'number' | 'check'
  value: Experiment
  change: (next: Experiment) => void
  technical?: boolean
  styles: Readonly<Record<string, string>>
}

export function RagExperiment({ mode, technical = false, value, change, styles }: Props) {
  const { hits, paragraphs, answer, cited, covered, supported } = replay(value)
  const [open, setOpen] = useState(false)
  const [run, setRun] = useState(false)
  const update = (patch: Partial<Experiment>) => { setRun(false); change({ ...value, ...patch }) }
  const reset = <button aria-label="重置图书馆实验" onClick={() => update(defaults)}><RotateCcw size={14}/></button>
  const k = <div className={styles.row}>
    <b>{technical ? '实验参数 K' : '最多保留几条'}</b>
    {[1, 2, 3, 4, 5].map(n => <button key={n} aria-pressed={value.k === n} onClick={() => update({ k: n })}>{n}</button>)}
    {reset}
  </div>
  const drop = <button aria-pressed={value.omit} onClick={() => update({ omit: !value.omit })}>{value.omit ? '恢复周日资料' : '移除周日资料'}</button>
  const numbering = mode === 'number'
  const toggle = <button onClick={() => update({ wrong: !value.wrong })}>{value.wrong ? '恢复原回答' : '换成周六的时间'}</button>
  if (numbering || mode === 'check') return <div className={styles.lab}>
    <div className={styles.row}><b>核对固定回答</b>{reset}</div>
    <div>{answer.slice(0, -3)}<button aria-expanded={open} onClick={() => setOpen(!open)}>[1]</button></div>
    {open && <div className={styles.output}>《图书馆指南》 · {cited?.content ?? '本轮没有这个编号'}</div>}
    {numbering && technical && <div className={styles.row}>
      <span>编号 n =</span>
      <button aria-pressed={value.zero} onClick={() => update({ zero: true })}>index</button>
      <button aria-pressed={!value.zero} onClick={() => update({ zero: false })}>index + 1</button>
    </div>}
    <div className={styles.row}>{mode === 'check' ? toggle : drop}
      <button className={styles.secondary} onClick={() => { setOpen(true); setRun(true) }}>运行核对</button>
    </div>
    {run && <div role="status" data-fail={!supported} className={styles.output}>
      {supported ? '通过 · 原文支持这句话。' : !cited ? '失败 · 没有编号 1。' : '失败 · 编号存在，时间或日期不符。'}
    </div>}
    {technical && <small>在副本中测试引用，项目源码保持原样。</small>}
  </div>
  return <div className={styles.lab}>
    {k}
    {technical && <div className={styles.mono}>LIMIT $4 · $4 = {value.k}</div>}
    <div aria-live="polite" className={styles.hits}>
      {hits.map(item => <span key={item.n}><b>[{item.n}]</b> {item.content}</span>)}
    </div>
    <div className={styles.row}>{drop}<span className={styles.output} data-fail={!covered}>{covered ? '找到周日时间' : '缺少周日时间'}</span></div>
    <small>本地截取预排样本 · {hits.length} / {paragraphs.length} 段。{mode === 'generate' && (covered ? '示例回答为周日 17:00 闭馆。' : '资料不足，应当拒答。')}</small>
  </div>
}
