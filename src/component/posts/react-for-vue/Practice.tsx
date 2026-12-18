import { useCallback, useEffect, useRef, useState } from 'react'
import { Lab } from './Lesson'

export function Composer() {
  const [draft, setDraft] = useState('')
  const [sent, setSent] = useState('')
  const field = useRef<HTMLInputElement>(null)
  const empty = !draft.trim()
  return <Lab title="从 v-model 拆出两步">
    <small>先输几个空格，再写一句话。哪一步能让按钮启用？</small>
    <form className="rv-composer" onSubmit={e => {
      e.preventDefault()
      if (empty) return
      setSent(draft.trim())
      setDraft('')
      field.current?.focus()
    }}>
      <input aria-label="受控输入练习" ref={field} maxLength={80} placeholder="试试只输入空格"
        value={draft} onChange={e => setDraft(e.target.value)}/>
      <button className="rv-primary" disabled={empty}>发送</button>
    </form>
    <div className="rv-values">
      <div>草稿 <code>draft = {JSON.stringify(draft)}</code></div>
      <div>渲染时计算 <code>empty = {String(empty)}</code></div>
    </div>
    <div className="rv-tip" role="status">{empty
      ? draft ? 'trim() 去掉首尾空白后没有文字，按钮保持禁用。'
        : sent ? '已在本地发送「' + sent + '」。草稿清空，按钮也随之禁用。' : '草稿为空，disabled 为真。'
      : '输入框用 value 回显草稿。现在可以点发送，或按回车。'}</div>
    <div className="rv-extra">这里的 onChange 像 Vue 文本框的 @input。每次渲染都重新计算 empty，无须再用一个 Effect 把结果写回 state。</div>
  </Lab>
}

function Draft({ room }: { room: string }) {
  const [draft, setDraft] = useState('')
  return <input aria-label={'会话 ' + room + ' 的草稿'} maxLength={80} placeholder="写一句话，再切换会话" value={draft} onChange={e => setDraft(e.target.value)}/>
}

const strategies = [
  ['复用同一位置', '<Draft room={id} />', '同一位置、同一类型，组件保留了上一份草稿。'],
  ['换 key 清空', '<Draft key={id} room={id} />', '换了 key 就重建输入框。切回去也不会找回刚刚卸载的草稿。'],
  ['按 ID 保存', 'value={drafts[id]}', '父组件用会话 ID 分开保存。回到 A，可以继续写 A 的话。'],
] as const

export function Drafts() {
  const [mode, select] = useState(0)
  const [room, change] = useState<'A' | 'B'>('A')
  const [drafts, save] = useState({ A: '', B: '' })
  return <Lab title="换个会话，草稿跟谁走？">
    <div className="rv-options">{strategies.map(([title], index) =>
      <button key={title} aria-pressed={mode === index} onClick={() => select(index)}>{title}</button>)}</div>
    <div className="rv-row">
      <div className="rv-options">{(['A', 'B'] as const).map(id =>
        <button key={id} aria-pressed={id === room} onClick={() => change(id)}>会话 {id}</button>)}</div>
      <code>{strategies[mode][1]}</code>
    </div>
    {mode === 2 ? <input aria-label={'会话 ' + room + ' 的草稿'} maxLength={80} value={drafts[room]} placeholder="写一句话，再切换会话"
      onChange={e => {
        const text = e.target.value
        save(old => ({ ...old, [room]: text }))
      }}/> : <Draft key={mode === 1 ? room : 'same'} room={room}/>}
    <div className="rv-tip" aria-live="polite">{strategies[mode][2]}</div>
    {mode === 2 && <div className="rv-values">
      <div>A 的草稿 <code>{JSON.stringify(drafts.A)}</code></div>
      <div>B 的草稿 <code>{JSON.stringify(drafts.B)}</code></div>
    </div>}
    <small>切换写法会卸载当前输入框。只有「按 ID 保存」把两份草稿留在父组件里。</small>
  </Lab>
}

const jobs = [
  ['计算能否发送', '检查草稿和 busy 就能得出答案。把结果再存一份反而要保持两份数据一致。'],
  ['点击后发送', '在用户提交的那一刻调用 sendMessage。监听草稿会把每次输入都当成发送。'],
  ['订阅当前会话', '界面需要持续跟外部连接同步。切换时先断开上一个会话，离开时也要断开。'],
]
const choices = ['渲染时计算', '事件处理函数', 'Effect']

export function Decide() {
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const correct = jobs.filter((_, i) => answers[i] === choices[i]).length
  return <Lab title="这段代码放在哪儿？">
    {jobs.map(([job, why], i) => <div className="rv-job" key={job}>
      <b>{job}</b>
      <div role="group" aria-label={job} className="rv-options">
        {choices.map(choice => <button key={choice} aria-pressed={answers[i] === choice}
          onClick={() => setAnswers({ ...answers, [i]: choice })}>{choice}</button>)}
      </div>
      <div role="status" data-miss={answers[i] && answers[i] !== choices[i]}>
        {answers[i] && (answers[i] === choices[i] ? '选对了。' : '再试一次。')}{answers[i] && why}
      </div>
    </div>)}
    <div className="rv-row">
      <span>已答对 {correct} / {jobs.length}</span>
      <button className="rv-link" disabled={!Object.keys(answers).length} onClick={() => setAnswers({})}>重新作答</button>
    </div>
  </Lab>
}

function Connection({ room, record }: { room: string; record: (entry: string) => void }) {
  useEffect(() => {
    record('连 ' + room)
    return () => record('断 ' + room)
  }, [room, record])
  return null
}

export function Connections() {
  const [room, select] = useState('A')
  const [draft, edit] = useState('')
  const [events, setEvents] = useState<string[]>([])
  const record = useCallback((entry: string) => setEvents(previous => [...previous.slice(-5), entry]), [])

  return <Lab title="改草稿会断开连接吗？">
    <small>用本地日志代替网络连接。先改草稿，再切到 B，最后离开。观察真实 Effect 的执行顺序。</small>
    {room && <Connection room={room} record={record}/>}
    <div className="rv-options">{['A', 'B'].map(id =>
      <button key={id} aria-pressed={room === id} onClick={() => select(id)}>打开 {id}</button>)}
      <button disabled={!room} onClick={() => select('')}>离开会话</button>
    </div>
    <input aria-label="订阅时的草稿" placeholder="写点草稿，观察连接记录" value={draft} disabled={!room}
      onChange={e => edit(e.target.value)} />
    <div className="rv-values">
      <div>会话 <code>{room || '已离开'}</code> · 公共草稿长度 <code>{draft.length}</code></div>
      <div role="status" aria-label="连接记录">{events.join(' → ') || '等待连接'}</div>
    </div>
    <div className="rv-extra">日志只保留最近六步。这个练习把记录函数作为 prop 传入，用 useCallback 保持它的引用稳定。Effect 依赖 [room, record]，改草稿时这两个值都没变。</div>
  </Lab>
}

const cases = [
  { phase: 'ready', draft: '', name: '空白草稿', label: '发送', disabled: true },
  { phase: 'ready', draft: '你好', name: '已有文字', label: '发送', disabled: false },
  { phase: 'submitted', draft: '', name: '等待首段', label: '取消等待', disabled: false },
  { phase: 'streaming', draft: '', name: '正在输出', label: '停止生成', disabled: false },
]

export function CheckButton() {
  const [split, setSplit] = useState(false)
  const [guard, setGuard] = useState(false)
  const results = cases.map(item => {
    const busy = item.phase === 'submitted' || item.phase === 'streaming'
    const busyLabel = split && item.phase !== 'streaming' ? '取消等待' : '停止生成'
    const label = busy ? busyLabel : '发送'
    const disabled = guard ? !busy && !item.draft.trim() : !item.draft.trim()
    return { name: item.name, phase: item.phase, label, disabled, pass: label === item.label && disabled === item.disabled }
  })
  const count = results.filter(item => item.pass).length
  return <Lab title="让同一个按钮通过四种场景">
    <small>发送后立即清空草稿。改改两处判断，看看哪些场景能通过。</small>
    <div className="rv-setting"><b>按钮文字</b>
      <div className="rv-options" role="group" aria-label="选择按钮文字">
        <button aria-pressed={!split} onClick={() => setSplit(false)}>只看 busy</button>
        <button aria-pressed={split} onClick={() => setSplit(true)}>先判断 streaming</button>
      </div>
    </div>
    <div className="rv-setting"><b>禁用条件</b>
      <div className="rv-options" role="group" aria-label="选择禁用条件">
        <button aria-pressed={!guard} onClick={() => setGuard(false)}>!draft.trim()</button>
        <button aria-pressed={guard} onClick={() => setGuard(true)}>!busy &amp;&amp; !draft.trim()</button>
      </div>
    </div>
    <table className="rv-cases" aria-label="按钮测试结果">
      <thead><tr><th>场景</th><th>按钮文字</th><th>状态</th><th>结果</th></tr></thead>
      <tbody>{results.map(item => <tr key={item.name}>
        <th scope="row">{item.name} <code>{item.phase}</code></th>
        <td>{item.label}</td>
        <td>{item.disabled ? '禁用' : '可点'}</td>
        <td data-miss={!item.pass}>{item.pass ? '通过' : '待改'}</td>
      </tr>)}</tbody>
    </table>
    <div className="rv-tip" role="status">通过 {count} / 4。{!guard ? '草稿已经空了，等待和输出时还点得动停止按钮吗？' :
      !split ? '按钮能点了。再想想，哪一项能把等待和输出分开？' : '四种情况都正确。打开下方参考写法，看看怎样让表单只在空闲时提交。'}</div>
  </Lab>
}
