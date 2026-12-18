type Challenge = { goal: string; hint: string; before: string; after: string }
type Exercise = { code: string; basic: Challenge; deep: Challenge }

export const tasks = {
  count: {
    code: `import { useState } from 'react'

export default function App() {
  const [n, setN] = useState(1)

  function add() {
    setN(n + 1)
    setN(n + 1)
    setN(n + 1)
  }

  return <>
    <h2>阿橘汽水 · {n} 罐</h2>
    <p>小计 ¥{n * 12}</p>
    <button onClick={add}>
      一次加三罐
    </button>
  </>
}`,
    basic: {
      goal: '点一次是 2 罐。把三行合成一次更新，让第一下变成 4 罐。',
      hint: '这次点击里的 n 始终是 1。知道总增量时，直接把 n + 3 交给 setN。',
      before: 'setN(n + 1)\n    setN(n + 1)\n    setN(n + 1)',
      after: 'setN(n + 3)',
    },
    deep: {
      goal: '保留三次调用，让每次都接上前一次的结果。连点两下应有 7 罐。',
      hint: '把函数交给 setN。用 console.log 打印点击函数里的 n，对比更新后的画面。',
      before: 'setN(n + 1)\n    setN(n + 1)\n    setN(n + 1)',
      after: 'setN(x => x + 1)\n    setN(x => x + 1)\n    setN(x => x + 1)\n    console.log("这次点击读到", n)',
    },
  },
  bubble: {
    code: `import { useState } from 'react'

const rows = [
  { id: 1, mine: true, text: '有货吗？' },
  { id: 2, mine: false, text: '还有 8 罐' },
  { id: 3, mine: false, text: '要几罐？' },
]

type Props = {
  row: typeof rows[number]
  onRetry?: (id: number) => void
}

function Bubble({ row, onRetry }: Props) {
  return <section>
    <p>{row.text}</p>
    <button onClick={() => onRetry?.(2)}>
      重试
    </button>
  </section>
}

export default function App() {
  const [id, setId] = useState(0)
  return <>
    {rows.map(m => (
      <Bubble key={m.id}
        row={m} onRetry={setId} />
    ))}
    <p>重试消息 ID · {id || '未选'}</p>
  </>
}`,
    basic: {
      goal: '第一条是顾客发的。用 JSX 条件渲染，只给两条助手回复显示重试按钮。',
      hint: '把 Vue 的 v-if 换成 {!row.mine && (…)}。顺便把写死的 ID 改成当前行的 ID。',
      before: '<button onClick={() => onRetry?.(2)}>\n      重试\n    </button>',
      after: '{!row.mine && (\n      <button onClick={() => onRetry?.(row.id)}>\n        重试\n      </button>\n    )}',
    },
    deep: {
      goal: '现在点哪条都重试 2。让父组件决定谁能重试，子组件回传实际的消息 ID。',
      hint: '像传入可选的事件监听器一样，父组件只给助手消息传 onRetry。子组件先检查回调是否存在。',
      before: '<button onClick={() => onRetry?.(2)}>\n      重试\n    </button>',
      after: '{onRetry && (\n      <button onClick={() => onRetry(row.id)}>\n        重试\n      </button>\n    )}',
    },
  },
  draft: {
    code: `import { useRef, useState } from 'react'

export default function App() {
  const [draft, setDraft] = useState('')
  const [sent, setSent] = useState('')
  const box = useRef<HTMLInputElement>(null)
  const empty = draft === ''

  function send() {
    setSent(draft.trim())
    setDraft('')
  }

  return <>
    <p>已发送 · {sent || '暂无'}</p>
    <input ref={box}
      placeholder="问问阿橘"
      value={draft}
      onChange={e => setDraft(e.target.value)}
    />
    <button disabled={empty} onClick={send}>
      发送
    </button>
  </>
}`,
    basic: {
      goal: '只输入空格时也能发送。改一行，让按钮在没有有效文字时禁用。',
      hint: '试试先 trim() 再判断。每次渲染都能重新计算 empty，无须保存第二份状态。',
      before: "draft === ''", after: '!draft.trim()',
    },
    deep: {
      goal: '点击发送后，自动聚焦已经清空的输入框，方便连发第二条。',
      hint: '模板 ref 对应 box.current。节点一直存在，发送事件里就能调用 focus()。',
      before: "setDraft('')", after: "setDraft('')\n    box.current?.focus()",
    },
  },
  rooms: {
    code: `import { useState } from 'react'

function Draft() {
  const [text, setText] = useState('')
  return <input value={text}
    placeholder="写一条草稿"
    onChange={e => setText(e.target.value)}
  />
}

export default function App() {
  const [id, setId] = useState('A')
  return <>
    <h2>会话 {id}</h2>
    <Draft />
    <button onClick={() =>
      setId(id === 'A' ? 'B' : 'A')
    }>切换会话</button>
  </>
}`,
    basic: {
      goal: '在 A 写草稿，切到 B。给 Draft 加一个 key，让每次切换都清空。',
      hint: '用当前会话 id 作为 key。切回 A 时组件会重新创建，旧草稿也会消失。',
      before: '<Draft />', after: '<Draft key={id} />',
    },
    deep: {
      goal: '让 A、B 分别保留草稿。两边各写一句，来回切换检查。',
      hint: '用 id 读写 drafts。写入时展开 old，再覆盖 [id]，保留另一个会话。',
      before: "setDrafts({ [id]: text })",
      after: "setDrafts(old => ({\n      ...old, [id]: text\n    }))",
    },
  },
  effect: {
    code: `import { useEffect, useState } from 'react'

function Room({ id }: { id: string }) {
  const [draft, edit] = useState('')

  useEffect(() => {
    console.log('连', id)
    return () => console.log('断', id)
  }, [id, draft])

  return <input value={draft}
    placeholder="试着改草稿"
    onChange={e => edit(e.target.value)}
  />
}

export default function App() {
  const [id, open] = useState('A')
  return <>
    <h2>会话 {id || '已离开'}</h2>
    {id && <Room id={id} />}
    <button onClick={() => open('A')}>A</button>
    <button onClick={() => open('B')}>B</button>
    <button onClick={() => open('')}>离开</button>
  </>
}`,
    basic: {
      goal: '改草稿时日志反复断开重连。只在切换会话时重新连接。',
      hint: 'Effect 里只读取了 id。改完后输几个字，再点 B 和离开，对照日志。',
      before: '[id, draft]', after: '[id]',
    },
    deep: {
      goal: '补上清理函数。先点 B，再离开，让日志依次出现连 A、断 A、连 B、断 B。',
      hint: '返回一个函数。它通过闭包记住建立连接时的 id，重新同步和卸载时都会执行。',
      before: '// 在这里返回清理函数',
      after: "return () => console.log('断', id)",
    },
  },
  agent: {
    code: `import { useEffect, useState } from 'react'

export default function App() {
  const [draft, edit] = useState('有货吗？')
  const [reply, write] = useState('')
  const [status, set] = useState('ready')
  const busy = status !== 'ready'
  const label = busy ? '停止生成' : '发送'

  useEffect(() => {
    if (!busy) return
    const text = '阿橘汽水还有 8 罐。'
    const timer = setTimeout(() => {
      set('streaming')
      const next = text.slice(0, reply.length + 1)
      write(next)
      if (next === text) set('ready')
    }, reply ? 450 : 1500)
    return () => clearTimeout(timer)
  }, [busy, reply])

  function act() {
    if (busy) {
      set('ready')
      return
    }
    write('')
    edit('')
    set('submitted')
  }

  return <>
    <small>{status}</small>
    <section>{reply || '等待回复'}</section>
    <input value={draft}
      placeholder="问问阿橘"
      onChange={e => edit(e.target.value)}
    />
    <button onClick={act}
      disabled={!busy && !draft.trim()}
    >{label}</button>
  </>
}`,
    basic: {
      goal: '点发送，等第一段出现。让等待时显示「取消等待」，输出时显示「停止生成」。',
      hint: '先判断 streaming，再判断 busy。预览只用本地计时器模拟库存回复。',
      before: "busy ? '停止生成' : '发送'",
      after: "status === 'streaming'\n    ? '停止生成'\n    : busy ? '取消等待' : '发送'",
    },
    deep: {
      goal: '在收到第一个字之前点取消。修好迟到的片段，让停止后回复不再变化。',
      hint: '观察日志。停止会让 busy 变成 false，Effect 的清理函数需要取消上一次的计时器。',
      before: "return () => console.log('未取消', timer)",
      after: 'return () => clearTimeout(timer)',
    },
  },
} satisfies Record<string, Exercise>

export type Topic = keyof typeof tasks

export function exercise(topic: Topic, deep: boolean) {
  const task = tasks[topic]
  const challenge = deep ? task.deep : task.basic
  let source = task.code
  if (deep && topic === 'draft') source = source.replace("draft === ''", '!draft.trim()')
  if (deep && topic === 'effect') source = source.replace('[id, draft]', '[id]').replace(task.deep.after, task.deep.before)
  if (deep && topic === 'agent') {
    source = source.replace(task.basic.before, task.basic.after)
      .replace(task.deep.after, task.deep.before)
      .replace("set('streaming')", "console.log('收到下一段')\n      set('streaming')")
  }
  if (deep && topic === 'rooms') source = `import { useState } from 'react'

export default function App() {
  const [id, setId] = useState('A')
  const [drafts, setDrafts] = useState<Record<string, string>>({
    A: '', B: ''
  })

  function edit(text: string) {
    setDrafts({ [id]: text })
  }

  return <>
    <h2>会话 {id}</h2>
    <input value={drafts[id] ?? ''}
      placeholder="写一条草稿"
      onChange={e => edit(e.target.value)}
    />
    <button onClick={() =>
      setId(id === 'A' ? 'B' : 'A')
    }>切换会话</button>
  </>
}`
  let solution = source.replace(challenge.before, challenge.after)
  if (deep && topic === 'bubble') solution = solution.replace('onRetry={setId}', 'onRetry={m.mine ? undefined : setId}')
  return { ...challenge, source, solution }
}
