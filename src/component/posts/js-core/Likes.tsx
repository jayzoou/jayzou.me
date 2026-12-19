import { useContext, useEffect, useRef, useState } from 'react'
import { Heart } from 'lucide-react'
import { jsChapters } from '../../../../shared/ai/chapters'
import { getArticle } from '../../../content/catalog'
import { Can } from '../vue/Can'
import { lessonMode } from '../event-loop/lessonMode'
import { Lab, Choices } from './Reading'
import { Playback } from '../../lab/Playback'
import { MapLink } from './Overview'
import './lesson.css'

function Cat() {
  return <svg viewBox="0 0 94 96" fill="none" aria-hidden="true" stroke="#512f1d" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
    <ellipse cx="45" cy="85" rx="37" ry="4" fill="#161e2777" stroke="none" />
    <path d="M28 75C-2 85 2 51 10 52S9 72 29 65" fill="#ffb254" />
    <path d="M26 49C12 74 18 85 37 81Q41 86 47 81C71 87 70 68 61 48" fill="#ffb558" />
    <path d="M31 81Q26 57 45 58Q60 57 56 81" fill="#fff2d6" stroke="none" />
    <path d="M20 32L21 10L36 21Q47 18 55 21L70 10L71 32C95 69 1 73 20 32Z" fill="#ffbd67" />
    <path d="M25 26V17L32 23M60 23L66 17V26" fill="#f38b70" stroke="none" />
    <ellipse cx="46" cy="45" rx="23" ry="13" stroke="none" fill="#fff2d6" />
    <path d="M38 22l2 6m6-7v7m8-6-2 6M30 39q4 4 8 0m15 0q4 4 8 0m-18 6 3 2 3-2M46 47v2m-5 0q2 4 5 0 3 4 5 0M13 44l11 1m-10 7 10-3m43-4 11-1m-11 5 9 3" />
    <path d="M36 68Q47 57 59 67L72 60V76L59 70Q46 81 36 68Z" fill="#9ed9e5" />
    <path d="M43 68h.2" strokeWidth="3" />
    <path d="M32 64q0 10 6 9m16-1q6 3 7-6" strokeWidth="5" stroke="#ffbd67" />
    <path d="M7 29h8m-4-4v8M78 19h9m-4-5v10" stroke="#ffdf82" />
  </svg>
}

type Id = 'A' | 'B'
const ids: Id[] = ['A', 'B']
function Cards({ current, counts, choose, hit }: {
  current: Id; counts: Record<Id, number>; choose?: (id: Id) => void; hit?: Id
}) {
  return <div className="js-cards">
    {ids.map(id => <button key={id} className="js-card" aria-pressed={current === id} aria-label={'打开文章 ' + id}
      aria-disabled={!choose} onClick={() => choose?.(id)}>
      <span className="js-card-head">{id}<small>{current === id ? '正在阅读' : choose ? '切到这篇' : ''}</small></span>
      {id === 'A' ? <Cat /> : <Can />}
      <span>{getArticle(id === 'A' ? '/posts/english/grammar' : '/posts/vue')?.title ?? `文章 ${id}`}</span>
      <b key={counts[id]} data-hit={hit === id}><Heart size={16} fill={hit === id ? 'currentColor' : 'none'} />{counts[id]}</b>
    </button>)}
  </div>
}

// Each request has its own promise. Manually resolve it to remove network timing from the lesson.
function createBlog() {
  class Article {
    constructor(readonly id: Id, public count: number) {}
    like() { this.count++ }
  }
  const posts = { A: new Article('A', 1), B: new Article('B', 8) }
  let current = posts.A
  const queue = new Map<Id, () => void>()
  function save(id: Id) {
    return new Promise<void>(resolve => queue.set(id, resolve))
  }
  return {
    read(id: Id) { current = posts[id] },
    send(fixed: boolean) {
      if (fixed) {
        const target = current
        return save(target.id).then(() => { target.like(); return target.id })
      }
      return save(current.id).then(() => { current.like(); return current.id })
    },
    reply(id: Id) { queue.get(id)?.(); queue.delete(id) },
    snapshot: () => ({ current: current.id, counts: { A: posts.A.count, B: posts.B.count }, waiting: [...queue.keys()] }),
  }
}

function Blog({ fixed, challenge = false }: { fixed: boolean; challenge?: boolean }) {
  const [blog, replace] = useState(createBlog)
  const [message, say] = useState('')
  const [hit, mark] = useState<Id>()
  const [auto, demo] = useState(0)
  const [view, display] = useState(blog.snapshot)
  const { current, waiting, counts } = view
  const mode = useContext(lessonMode)
  const live = useRef<ReturnType<typeof createBlog> | null>(blog)
  useEffect(() => {
    live.current = blog
    return () => { live.current = null }
  }, [blog])
  function reset() {
    const next = createBlog()
    replace(next)
    display(next.snapshot())
    demo(0)
    mark(undefined)
    say('')
  }
  function read(id: Id) {
    blog.read(id)
    display(blog.snapshot())
  }
  function send() {
    const sent = blog.snapshot().current
    mark(undefined)
    say('')
    void blog.send(fixed).then(id => {
      if (live.current !== blog) return
      display(blog.snapshot())
      mark(id)
      say(sent === id ? '发给 ' + sent + ' 的请求，赞也加给了 ' + id + '。' :
        '发给 ' + sent + ' 的请求，赞却加给了 ' + id + '。回调读到了切换后的 current。')
    })
    display(blog.snapshot())
  }
  useEffect(() => {
    if (!auto || mode === 'read') return
    const timer = window.setTimeout(() => {
      if (auto === 1) { blog.read('B'); display(blog.snapshot()); demo(2) }
      else { blog.reply('A'); demo(0) }
    }, 1350)
    return () => clearTimeout(timer)
  }, [auto, blog, mode])

  const pending = waiting[0]
  function prompt() {
    if (message) return message + (pending ? ' 还有 ' + pending + ' 在等回复。' : '')
    if (!pending) return challenge ? '分别给 A、B 点赞，再让 B 先回复。' : '先给 ' + current + ' 点个赞。服务器会等你准备好再回复。'
    if (waiting.length === 2) return '两篇文章都在等回复。让 B 先回来，再试试 A。'
    const next = current === 'A' ? 'B' : 'A'
    const action = current === pending ? '趁回复还没到，试着切到 ' + next + '。' :
      challenge ? '现在给 ' + current + ' 也点个赞。' : '现在让服务器回复，看看谁的数字会变。'
    return '请求 ' + pending + ' 在等待。' + action
  }
  return <>
    <Cards current={current} counts={counts} hit={hit} choose={auto ? undefined : read} />
    <div className="js-route"><span data-lit={!!pending || !!message}>发送请求</span>→<span data-lit={!!pending}>等待回复</span>→<span data-lit={!!message}>更新点赞</span></div>
    <div className="js-prompt" role="status">{prompt()}</div>
    <div className="js-buttons">
      {!pending && message && !challenge ? <button className="js-primary" onClick={reset}>再试一次</button> :
        (!pending || challenge) && <button className="js-primary" disabled={waiting.includes(current)} onClick={send}>给 {current} 点赞</button>}
      {waiting.map(id => <button className="js-primary" key={id} disabled={!!auto} onClick={() => blog.reply(id)}>让服务器回复 {id}</button>)}
      {!challenge && !message && !pending && current === 'A' &&
        <button onClick={() => { send(); demo(1) }}>自动演示一次</button>}
      {(pending || challenge || (!message && current === 'B')) && <button onClick={reset}>重置</button>}
    </div>
  </>
}

export function Opening() {
  return <section className="js-box js-start" aria-label="点错的赞" data-knowledge-exclude="">
    <div className="js-question">给 A 点了赞，怎么加到了 B？</div>
    <Blog fixed={false} />
    <MapLink />
  </section>
}

const frames = [
  ['值与类型', '打开文章 A。变量 current 指向 A，初始有 1 个赞。'],
  ['作用域', '点击点赞。函数向外找到 current，此刻它指向 A。'],
  ['Promise', '立刻读取 current.id，发出 A 的请求。'],
  ['闭包', '登记回调，点赞函数执行结束。回调还能访问 current。'],
  ['值与类型', '切到 B。给 current 重新赋值，已发出去的 ID 仍然是 A。'],
  ['事件循环', 'A 的请求成功，then 回调进入微任务队列。'],
  ['原型', '回调开始执行。再次读出 current，沿着 B 的原型链找到 like。'],
  ['this', '执行 B 的 like，this 指向 B。B 得到一个赞。'],
]

export function RepairBlog() {
  const [step, seek] = useState(0)
  const [fixed, fix] = useState(0)
  return <>
    <Lab title="把点错的赞放慢">
      <div className="js-path"><span>发出的 ID<b>{step >= 2 ? 'A' : '—'}</b></span>→<span>current<b>{step >= 4 ? 'B' : 'A'}</b></span>→<span>收到赞<b>{step === 7 ? 'B' : '—'}</b></span></div>
      <div className="js-chips">{jsChapters.map(({ title }) =>
        <span key={title} data-lit={title === frames[step][0]}>{title}</span>)}</div>
      <div className="js-prompt" role="status">{step + 1} / 8 {frames[step][1]}</div>
      <Playback step={step} seek={seek} last={frames.length - 1} label="点赞回放" />
    </Lab>
    <Lab title="什么时候记住目标文章？">
      <Choices label="选择时机" options={['收到回复时', '点击点赞时'] as const} value={fixed ? '点击点赞时' : '收到回复时'} onChange={v => fix(Number(v === '点击点赞时'))} />
      <div className="js-source">{fixed ? 'const target = current\nsave(target.id).then(() => target.like())' : 'save(current.id).then(() => current.like())'}</div>
      <Blog key={fixed} fixed={!!fixed} challenge />
    </Lab>
  </>
}
