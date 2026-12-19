import { useContext, useEffect, useRef, useState } from 'react'
import { Heart } from 'lucide-react'
import { jsChapters } from '../../../../shared/ai/chapters'
import { lessonMode } from '../event-loop/lessonMode'
import { Lab, Choices } from './Reading'
import { Playback } from '../../lab/Playback'
import { Portrait } from './StudioArt'
import './lesson.css'

type Id = 'A' | 'B'
const ids: Id[] = ['A', 'B']
const cats = { A: '阿橘', B: '芝麻' } as const
const strategies = ['回复时再看', '点击时记住'] as const
type Strategy = typeof strategies[number]

function Cards({ current, counts, choose, hit }: {
  current: Id; counts: Record<Id, number>; choose?: (id: Id) => void; hit?: Id
}) {
  return <div className="js-cards">
    {ids.map(id => <button key={id} className="js-card" aria-pressed={current === id} aria-label={'打开' + cats[id] + '的照片'}
      aria-description={counts[id] + ' 个赞'} aria-disabled={!choose} onClick={() => choose?.(id)}>
      <span className="js-card-head">{cats[id]}<small>{current === id ? '正在看' : choose ? '看这张' : ''}</small></span>
      <Portrait name={cats[id]} avatar />
      <b key={counts[id]} data-hit={hit === id}><Heart size={16} fill={hit === id ? 'currentColor' : 'none'} />{counts[id]}</b>
    </button>)}
  </div>
}

// Each request has its own promise. Manually resolve it to remove network timing from the lesson.
function createAlbum() {
  class Cat {
    constructor(readonly id: Id, public count: number) {}
    like() { this.count++ }
  }
  const catsById = { A: new Cat('A', 1), B: new Cat('B', 8) }
  let current = catsById.A
  let turned = false
  const queue = new Map<Id, () => void>()
  function save(id: Id) {
    return new Promise<void>(resolve => queue.set(id, resolve))
  }
  return {
    read(id: Id) {
      if (queue.size && id !== current.id) turned = true
      current = catsById[id]
    },
    send(strategy: Strategy) {
      turned = false
      if (strategy === '点击时记住') {
        const target = current
        return save(target.id).then(() => { target.like(); return target.id })
      }
      return save(current.id).then(() => { current.like(); return current.id })
    },
    reply(id: Id) { queue.get(id)?.(); queue.delete(id) },
    snapshot: () => ({ turned, current: current.id, counts: { A: catsById.A.count, B: catsById.B.count }, waiting: [...queue.keys()] }),
  }
}

export function Album() {
  const [strategy, select] = useState<Strategy>('回复时再看')
  return <section className="js-box js-start" aria-label="相册里的赞" data-knowledge-exclude="">
    <div className="js-between"><strong>相册里的赞</strong><small>本地模拟 · 切换写法会重置</small></div>
    <Choices label="写法" options={strategies} value={strategy} onChange={select} />
    <Requests key={strategy} strategy={strategy} />
  </section>
}

function Requests({ strategy, challenge = false }: { strategy: Strategy; challenge?: boolean }) {
  const [album, replace] = useState(createAlbum)
  const [message, say] = useState('')
  const [hit, mark] = useState<Id>()
  const [auto, demo] = useState(0)
  const [view, display] = useState(album.snapshot)
  const { current, waiting, counts } = view
  const mode = useContext(lessonMode)
  const live = useRef<ReturnType<typeof createAlbum> | null>(album)
  useEffect(() => {
    live.current = album
    return () => { live.current = null }
  }, [album])
  function reset() {
    const next = createAlbum()
    replace(next)
    display(next.snapshot())
    demo(0)
    mark(undefined)
    say('')
  }
  function read(id: Id) {
    album.read(id)
    display(album.snapshot())
  }
  function send() {
    const sent = album.snapshot().current
    mark(undefined)
    say('')
    void album.send(strategy).then(id => {
      if (live.current !== album) return
      const next = album.snapshot()
      display(next)
      mark(id)
      const destination = '发给' + cats[sent] + '的请求，'
      if (challenge) {
        say(destination + (id === sent ? '赞也加给了' : '赞却加给了') + cats[id] + '。')
      } else if (strategy === '点击时记住') {
        const note = !next.turned ? '再试试先翻页。' : '中途怎么翻页，赞都归' + cats[sent] + '。'
        say('点击时就认准了' + cats[sent] + '。' + note)
      } else if (id !== sent) {
        say(destination + '赞却加给了' + cats[id] + '。再试一次，回复前偷偷翻回来呢？')
      } else if (next.turned) {
        say('翻走又翻回，赞还是给了' + cats[id] + '。回复那一刻，current 又是它了。')
      } else {
        say('赞加给了' + cats[id] + '。再试一次，这回抢在回复前翻页。')
      }
    })
    display(album.snapshot())
  }
  useEffect(() => {
    if (!auto || mode === 'read') return
    const timer = window.setTimeout(() => {
      if (auto === 1) { album.read('B'); display(album.snapshot()); demo(2) }
      else { album.reply('A'); demo(0) }
    }, 1350)
    return () => clearTimeout(timer)
  }, [auto, album, mode])

  const pending = waiting[0]
  function prompt() {
    if (message) return message + (pending ? ' 还有' + cats[pending] + '在等回复。' : '')
    if (!pending) return challenge ? '分别给阿橘和芝麻点赞，再让芝麻先收到回复。' :
      '给' + cats[current] + '点个赞。你可以等回复，也可以先点另一张照片翻页。'
    if (waiting.length === 2) return '两只猫都在等回复。先回芝麻，再回阿橘。'
    const wait = '正在等' + cats[pending] + '的回复。'
    if (auto) return wait + (auto === 1 ? '现在翻到芝麻。' : '看看谁会多一个赞。')
    if (!challenge) return wait + '你可以点另一张照片翻页，也可以让服务器先回复。'
    return wait + (current === pending ? '再打开另一张照片。' : '给' + cats[current] + '也点个赞。')
  }
  return <>
    <Cards current={current} counts={counts} hit={hit} choose={auto ? undefined : read} />
    {challenge && <div className="js-route"><span data-lit={!!pending || !!message}>发送请求</span>→<span data-lit={!!pending}>等待回复</span>→<span data-lit={!!message}>更新点赞</span></div>}
    <div className="js-prompt" role="status">{prompt()}</div>
    <div className="js-buttons">
      {!pending && message && !challenge ? <button className="js-primary" onClick={reset}>再试一次</button> :
        (!pending || challenge) && <button className="js-primary" disabled={waiting.includes(current)} onClick={send}>给{cats[current]}点赞</button>}
      {waiting.map(id => <button className="js-primary" key={id} disabled={!!auto} onClick={() => album.reply(id)}>{challenge ? '让服务器回复' + cats[id] : '让服务器回复'}</button>)}
      {!challenge && !message && !pending && current === 'A' &&
        <button onClick={() => { send(); demo(1) }}>自动演示一次</button>}
      {(pending || challenge || (!message && current === 'B')) && <button onClick={reset}>重置</button>}
    </div>
  </>
}

const frames = [
  ['值与类型', '打开阿橘的照片。变量 current 指向阿橘，初始有 1 个赞。'],
  ['作用域', '点击点赞。函数向外找到 current，此刻它指向阿橘。'],
  ['Promise', '立刻读取 current.id，发出阿橘的请求。'],
  ['闭包', '登记回调，点赞函数执行结束。回调还能访问 current。'],
  ['值与类型', '切到芝麻。给 current 重新赋值，已发出去的 ID 仍然是阿橘的编号。'],
  ['事件循环', '阿橘的请求成功，then 回调进入微任务队列。'],
  ['原型', '回调开始执行。再次读出 current，沿着芝麻的原型链找到 like。'],
  ['this', '执行芝麻的 like，this 指向芝麻。芝麻得到一个赞。'],
]

export function Replay() {
  const [step, seek] = useState(0)
  return <Lab title="把点错的赞放慢">
    <div className="js-path"><span>发给谁<b>{step >= 2 ? '阿橘' : '—'}</b></span>→<span>current<b>{step >= 4 ? '芝麻' : '阿橘'}</b></span>→<span>收到赞<b>{step === 7 ? '芝麻' : '—'}</b></span></div>
    <div className="js-chips">{jsChapters.map(({ title }) =>
      <span key={title} data-lit={title === frames[step][0]}>{title}</span>)}</div>
    <div className="js-prompt" role="status">{step + 1} / 8 {frames[step][1]}</div>
    <Playback step={step} seek={seek} last={frames.length - 1} label="点赞回放" />
  </Lab>
}

export function ReplyChallenge() {
  const [strategy, select] = useState<Strategy>('回复时再看')
  return <Lab title="两只猫的回复倒着来">
    <Choices label="写法" options={strategies} value={strategy} onChange={select} />
    <Requests key={strategy} strategy={strategy} challenge />
  </Lab>
}
