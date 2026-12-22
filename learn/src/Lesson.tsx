import { ReadingLink } from './ReadingLink'
import {ByteTrial} from './ByteTrial'
import { useState } from 'react'
import { ArrowRight, ArrowUpRight, ChevronDown, RotateCcw } from 'lucide-react'
import type { LessonProps } from './App'
import { LessonFrame, Quiz } from './LessonFrame'
import { href, labs, number, type LabId, type BuildId } from './course'
import { content } from './content'
import { Cat } from './NightDesk'
import { ModelGuide } from './ModelGuide'
import { Build } from './Build'
import { steps } from './steps'
import { Challenge } from './Challenge'
import { Chunks, Stream, Receipt, Conflict } from './Experiments'

const experiments = { chunks: Chunks, stream: Stream, 'lost-ack': Receipt, conflict: Conflict }

function Acceptance() {
  const checks: [LabId, string, string][] = [
    ['chunks', '问阿橘一道面试题', '输入「给我出一道前端面试题」。只出现一个回答气泡，字在同一行接着出现，不会只剩最后几个字。'],
    ['stream', '最后一个字到达后断开', '选择「结束前断流」，发「记住，我的代号是小满」。点「追问代号」后展开本次请求，确认没有带上刚刚断掉的这一轮。'],
    ['lost-ack', '只丢掉保存回执', '选「回执丢失」发一条消息。页面先显示待确认。点「核对本次提交」应提示已保存。重读历史，检查是否只有一份答复。'],
    ['conflict', '让旧标签页晚一步提交', '选「另一窗口先写」，发送后加载最新对话。先写入的答复应保留，原问题应回到输入框，手动确认后再发送。'],
  ]
  return <section id="checklist" className="explain">
    <h2>用上面的成品做四项验收</h2>
    <p>给每轮问答分配一个操作标识，记录发起时的会话版本。把气泡、下一次请求和服务端历史放在一起查。</p>
    {checks.map(([id, action, result]) =>
      <details key={id} className="acceptance">
        <summary>{action}</summary>
        <p>{result}</p><a href={href(id)} className="inline-link">重做第 {number(id)} 节 <ArrowRight size={14}/></a>
      </details>)}
  </section>
}

function ExperimentPanel({ id, progress }: Pick<LessonProps, 'progress'> & { id: LabId }) {
  const [attempt, repeat] = useState(0)
  const [hint, reveal] = useState(0)
  const info = content[id]
  const Experiment = experiments[id]
  return <>
    <p className="intro">{info.intro}</p>
    <section className="work" aria-label="动手实验">
      <div className="between">
        <strong className="kicker"><span className="signal"/>{id === 'chunks' ? 'React 实测' : '本地模拟'}</strong>
        <button className="quiet" onClick={() => { repeat(attempt + 1); reveal(0) }}><RotateCcw size={14}/>重置实验</button>
      </div>
      <p>{info.instruction}</p>
      <Experiment key={attempt} onTry={() => progress.mark('tried')}/>
      <div className="hints">
        <div className="between">
          <button className="quiet" onClick={() => reveal((hint + 1) % 3)}><Cat/>{['阿橘提示', '再给个提示', '收起提示'][hint]}</button>
          <a href="#explain" className="quiet">直接看解释 <ChevronDown size={14}/></a>
        </div>
        {info.hints.slice(0, hint).map(text => <p key={text}>{text}</p>)}
      </div>
    </section>
    <section id="explain" className="explain">
      <h2>{info.principle}</h2><p>{info.explanation}</p>
      <pre><code>{info.example}</code></pre>
    </section>
  </>
}

const firstQuiz = {
  question: '等阿橘回答时，我又点了一次发送。怎样防止同一个问题被发两次？',
  options: [
    ['只清空气泡', '清掉气泡不会阻止请求。试着观察发送按钮什么时候恢复可用。'],
    ['发送时加锁，请求结束后释放', '在等待前禁用发送并在处理函数里检查状态。用 finally 释放，失败后也能再次发送。'],
    ['等回复到了再禁用按钮', '这时很可能已经发出两份请求。应该在发起请求之前加锁。'],
  ],
  answer: 1,
}

function Practice({ id, progress }: Pick<LessonProps, 'progress'> & { id: BuildId }) {
  const info = id === 'start' ? firstQuiz : content[id]
  return <>
    <Build id={id} progress={progress}/>
    {id !== 'start' && <details id="experiment" className="lab-more">
      <summary>拆开看 · {labs.find(u => u.id === id)?.labTitle}</summary>
      <ExperimentPanel id={id} progress={progress}/>
    </details>}
    {id==='chunks' && <section className="explain"><ByteTrial/><p><a className="inline-link" href="/courses/streaming-markdown/split/">短课 · 拆开粗体标记，试试流式 Markdown</a></p></section>}
    <Quiz info={info} progress={progress}/>
    <p className="next-goal">{steps[id].next}</p>
  </>
}

export function Lesson(props: LessonProps) {
  const { unit, progress, lab } = props
  if ('version' in unit) return null
  const { id } = unit
  return <LessonFrame {...props}>
      {lab && id !== 'start' && id !== 'challenge' ? <>
        <ExperimentPanel id={id} progress={progress}/>
        <div className="actions">
          <a className="primary" href={href(id)}>在对话框里试 <ArrowRight size={16}/></a>
          <a className="subtle" href={href(id) + '#quiz'}>做这节的练习题</a>
        </div>
      </> : id === 'challenge' ? <>
        <Build id="conflict" final progress={progress}/>
        <Acceptance/>
        <ModelGuide/>
        <h2>换个场景再判断</h2>
        <p className="intro">面试教练提交评分时超时了。三个案例互相独立。系统支持按操作标识查询，只有明确回滚且允许重试的请求才可以沿用原标识重发。</p>
        <Challenge progress={progress}/>
      </> : <Practice id={id} progress={progress}/>}
      {id !== 'start' && id !== 'challenge' && <p><ReadingLink className="inline-link" route={id === 'lost-ack' ? 'receipt' : id}>博客 · {content[id].source} <ArrowUpRight size={14}/></ReadingLink></p>}
  </LessonFrame>
}
