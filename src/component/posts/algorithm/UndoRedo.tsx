import { useState, type ReactNode } from 'react'
import { Redo2, Undo2 } from 'lucide-react'
import { Lab, Pick } from './Kit'
import { Source } from './Lesson'
import './order.css'

const shapes = ['圆', '方', '三角'] as const
type Shape = typeof shapes[number]
type Action = Shape | '撤销' | '重做'
const initial: Action[] = ['圆', '方']
const rules = ['两个栈', '撤销即丢弃'] as const

function replay(actions: Action[], save: boolean) {
  const past: Shape[] = []
  const future: Shape[] = []
  let message = ''
  let line = 3
  for (const action of actions) {
    if (action === '撤销') {
      const shape = past.pop()
      if (shape && save) future.push(shape)
      message = shape ? shape + (save ? ' 移到重做栈顶。' : ' 被丢弃，无法重做。') : '画布已经空了。'
      line = 7
    } else if (action === '重做') {
      const shape = future.pop()
      if (shape) past.push(shape)
      message = shape ? '恢复了' + shape + '。' : '没有保存撤掉的那一笔，无法重做。'
      line = 10
    } else {
      if (past.length === 6) continue
      past.push(action)
      line = future.length ? 4 : 3
      message = future.length ? '画了新的一笔，原来的重做栈清空。' : action + ' 成了历史栈顶。'
      future.length = 0
    }
  }
  return { past, future, message, line }
}

function Mark({ shape }: { shape: Shape }) {
  return <svg viewBox="0 0 80 80" aria-hidden="true" data-shape={shape} stroke="currentColor"
    strokeWidth="3" fill="currentColor" fillOpacity=".16" strokeLinejoin="round">
    {shape === '圆' ? <circle cx="40" cy="40" r="32"/> : shape === '方'
      ? <rect x="10" y="10" width="60" height="60" rx="7"/> : <path d="M40 6L76 70H4Z"/>}
  </svg>
}

function Stack({ name, values }: { name: string; values: Shape[] }) {
  return <div className="ao-stack" role="group" aria-label={name}>
    <span>{name}</span>
    <div>{values.length ? values.map((shape,i) => <span key={i} data-shape={shape}>{shape}</span>) : '空'}</div>
    <small>{values.length ? '栈顶' : '—'}</small>
  </div>
}

export default function UndoRedo({ children }: { children: ReactNode }) {
  const [actions, set] = useState(initial)
  const [rule, choose] = useState<typeof rules[number]>(rules[0])
  const save = rule === rules[0]
  const { past, future, message, line } = replay(actions, save)
  const add = (value: Action) => set([...actions, value])
  const limit = past.length === 6
  return <>
    <Lab title="撤销重做栈">
      <Pick label="撤销方式" options={rules} value={rule} change={choose}/>
      <div className="ao-canvas" role="img" aria-label={'画布，'+(past.join('、') || '空')}>
        {past.map((shape,i) => <Mark key={i+shape} shape={shape}/>)}
        {!past.length && <span>画布空了</span>}
      </div>
      <div className="al-actions ao-main">
        <button className="al-primary" disabled={!past.length} onClick={() => add('撤销')}><Undo2 aria-hidden size={16}/>撤销一步</button>
        <button disabled={!future.length} onClick={() => add('重做')}><Redo2 aria-hidden size={16}/>重做一步</button>
        <button onClick={() => { set(initial); choose(rules[0]) }}>重置</button>
      </div>
      <Stack name="历史栈" values={past}/>
      <Stack name="重做栈" values={future}/>
      <div className="ax-status" role="status">
        {actions === initial ? '先画圆，再画方。试试连撤两次。' : message}
        <strong>{future.length ? '下一次重做会恢复'+future.at(-1)+'。' : limit ? '画板已满，撤销一笔再画。' : ''}</strong>
      </div>
      <div className="al-actions ao-draw">
        {shapes.map(shape => <button key={shape} disabled={limit} onClick={() => add(shape)}><Mark shape={shape}/>画{shape}</button>)}
      </div>
      <div className="al-note">切换撤销方式，重放同一组操作。</div>
    </Lab>
    <Source line={save ? line : undefined}>{children}</Source>
  </>
}

const ends = ['队首取出', '栈顶取出'] as const

export function Printer() {
  const [rule, choose] = useState<typeof ends[number]>(ends[0])
  const [jobs, setJobs] = useState(['A','B','C'])
  const [printed, setPrinted] = useState<string[]>([])
  const index = rule === ends[0] ? 0 : jobs.length-1
  function reset() {
    setJobs(['A','B','C'])
    setPrinted([])
  }
  return <Lab title="打印顺序">
    <Pick label="取件规则" options={ends} value={rule} change={value => { choose(value); reset() }}/>
    <div className="ao-docs">
      先到{jobs.length ? jobs.map((id,i) => <b key={id} data-next={i===index}>{id}</b>) : '　已清空　'}后到
    </div>
    <div className="al-actions">
      <button className="al-primary" disabled={!jobs.length} onClick={() => {
        setPrinted([...printed, jobs[index]])
        setJobs(jobs.filter((_,i) => i !== index))
      }}>打印一份</button>
      <button disabled={jobs.length+printed.length>=6} onClick={() => setJobs([...jobs,'ABCDEF'[jobs.length+printed.length]])}>再来一份</button>
      <button onClick={reset}>重置</button>
    </div>
    <div className="ax-status" role="status">已打印 {printed.join(' → ') || '无'}
      <strong>{jobs.length ? '下一份是 '+jobs[index] : '全部打印完毕'}</strong>
    </div>
  </Lab>
}
