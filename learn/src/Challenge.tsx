import { useState } from 'react'
import { ArrowRight, Check, Trophy } from 'lucide-react'
import { href, overview } from './course'
import type { Progress } from './progress'

const cases = [
  {
    id: 'R17', records: ['客户端 · HTTP 超时', '发送日志 · 本次操作 R17', '屏幕 · 评分 86', '提交表 · R17 已写入 v5'],
    pair: [1, 3], answer: 0, reason: '提交表确认 R17 已经完成。重新读取这份评分即可，重发会带来重复写入的风险。',
  },
  {
    id: 'R28', records: ['提交表 · R29 已写入 v5', '客户端 · 等待了 30 秒', '浏览器 · 旧评分仍在', '发送日志 · 本次操作 R28，基于 v4'],
    pair: [0, 3], answer: 2, reason: 'v5 对应的是 R29。R28 的最终结果还不清楚，先按 R28 查证，再核对冲突，不能覆盖别人的新评分。',
  },
  {
    id: 'R36', records: ['发送日志 · 本次操作 R36', '事务终态 · R36 已回滚，允许重试', '旧气泡 · 尚未保存', '浏览器 · 连接已断开'],
    pair: [0, 1], answer: 1, reason: 'R36 已经确定回滚。按本题的服务端约定，可以沿用原操作标识重试，提交时仍要核对版本。',
  },
]
const actions = ['读取已保存的本次评分', '沿用原操作标识重试', '暂缓重发，按本次标识查证']
export function Challenge({ progress }: { progress: Progress }) {
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<number[]>([])
  const [action, setAction] = useState<number>()
  const [checked, check] = useState(false)
  const [helped, help] = useState(false)
  const [clean, setClean] = useState(0)
  const sample = cases[index]
  function next(n: number) {
    setIndex(n)
    setAction(undefined)
    setPicked([])
    check(false)
    help(false)
    if (n === 0) setClean(0)
  }
  if (!sample) return <section className="work finish">
    <Trophy size={32}/><h2>三份评分都排查完了</h2>
    <p>首次独立答对 {clean} / 3 组。遇到超时，先拿本次操作标识查结果，再决定读取、重试，还是继续核对。</p>
    <div className="actions"><a href={overview} className="primary">查看课程进度 <ArrowRight size={16}/></a>
      <button className="subtle" onClick={() => next(0)}>重新挑战</button></div>
  </section>
  const evidence = sample.pair.every(i => picked.includes(i))
  const correct = evidence && action === sample.answer
  const complete = checked && correct
  function submit() {
    check(true)
    if (correct && !helped) setClean(clean + 1)
    if (!correct) help(true)
    if (correct && index === cases.length - 1) progress.finishChallenge(clean + Number(!helped))
    else progress.mark('tried')
  }
  return <section className="work">
    <div className="between"><strong>案例 {index + 1} / {cases.length} 评分请求超时</strong>
      <button className="quiet" onClick={() => next(0)}>从头再来</button></div>
    <fieldset><legend>选两份能把本次请求与服务端结果对应起来的记录</legend>
      {sample.records.map((label, i) => <label key={label}>
        <input type="checkbox" disabled={complete || (picked.length === 2 && !picked.includes(i))} checked={picked.includes(i)}
          onChange={e => { check(false); setPicked(e.target.checked ? [...picked, i] : picked.filter(x => x !== i)) }}/>
        {label}
      </label>)}
    </fieldset>
    <fieldset><legend>接下来怎么处理？</legend>
      {actions.map((label, i) => <label key={label}>
        <input type="radio" name="action" disabled={complete} checked={action === i} onChange={() => { check(false); setAction(i) }}/>{label}
      </label>)}
    </fieldset>
    {checked && <div role="status" className={correct ? 'feedback right' : 'feedback'}>
      <b>{correct ? '判断正确' : '再查一遍'}</b>
      <p>{!evidence ? '屏幕和耗时无法确认这次写入。找出发送日志里的操作标识，再核对提交表或事务终态。' :
        !correct ? '对照 ' + sample.id + '。这份服务端记录能确认本次操作的最终结果吗？' : sample.reason}</p>
      {!correct && <a href={href('lost-ack') + '#explain'} className="inline-link">回看保存与回执</a>}
    </div>}
    {complete ? <button className="primary" onClick={() => next(index + 1)}>{index === 2 ? '查看结果' : '下一份评分'}<ArrowRight size={16}/></button>
      : <button className="primary" onClick={submit} disabled={picked.length !== 2 || action === undefined}><Check size={16}/>核对判断</button>}
    <details key={sample.id} onToggle={e => { if (e.currentTarget.open && !complete) help(true) }}>
      <summary>直接看本题解析</summary><p>{sample.reason}</p>
    </details>
  </section>
}
