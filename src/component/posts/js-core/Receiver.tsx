import { useState } from 'react'
import { Lab } from './Reading'
import { Cat } from './Studio'
import { Portrait } from './StudioArt'

const models = { a: new Cat('阿橘', '红围巾'), b: new Cat('芝麻', '黄围巾') }

export function Pose() {
  const [speaker, choose] = useState<'a' | 'b'>()
  return <Lab title="让两只猫念同一句台词">
    <div className="js-cards">
      {(['a', 'b'] as const).map(id => <button type="button" key={id} className="js-card"
        aria-pressed={speaker === id} onClick={() => choose(id)}>
        <Portrait name={models[id].name} avatar />
        <code>{id}.pose()</code>
      </button>)}
    </div>
    <p role="status">{speaker ? '这次 this 是 ' + speaker + '。它说「' + models[speaker].pose() + '」。' :
      '点一只猫，看看它怎么介绍自己。'}</p>
  </Lab>
}

function createCats() {
  function like(this: { count: number } | void, n = 1) {
    if (!this) throw new TypeError('this 是 undefined，无法读取 count')
    this.count += n
  }
  const a = { count: 0, like }
  const b = { count: 0, like }
  const bound = like.bind(a)
  return {
    a, b,
    calls: [
      ['a.like()', () => a.like()],
      ['b.like()', () => b.like()],
      ['like()', () => like()],
    ] as const,
    advanced: [
      ['like.call(a)', () => like.call(a)],
      ['like.call(b)', () => like.call(b)],
      ['like.apply(b, [2])', () => like.apply(b, [2])],
      ['bound.call(b)', () => bound.call(b)],
      ['() => a.like()', () => (() => a.like())()],
    ] as const,
  }
}

export function Receiver({ advanced = false }: { advanced?: boolean }) {
  const [cats] = useState(createCats)
  const [last, setLast] = useState('选一种调用方式')
  const [counts, setCounts] = useState([0, 0])
  function invoke(label: string, call: () => void) {
    const { a, b } = cats
    try {
      call()
      setLast(label + ' → this 指向 ' + (a.count !== counts[0] ? 'a' : 'b'))
      setCounts([a.count, b.count])
    } catch (error) {
      setLast(label + ' → ' + String(error))
    }
  }
  return <Lab title={advanced ? '指定接收者' : '这次给哪只猫点赞？'}>
    <div className="js-source">{'function like(n = 1) { this.count += n }'}{advanced && <><br />{'const bound = like.bind(a)'}</>}</div>
    <div className="lesson-controls">
      {(advanced ? cats.advanced : cats.calls).map(([label, call]) =>
        <button type="button" key={label} onClick={() => invoke(label, call)}>{label}</button>)}
      <button type="button" onClick={() => {
        cats.a.count = cats.b.count = 0
        setCounts([0, 0])
        setLast('选一种调用方式')
      }}>重置</button>
    </div>
    <div className="js-path"><span data-lit={last.endsWith('指向 a')}>阿橘<b>{counts[0]} 赞</b></span>
      <small>← this →</small><span data-lit={last.endsWith('指向 b')}>芝麻<b>{counts[1]} 赞</b></span></div>
    <p role="status">{last}</p>
  </Lab>
}

export function Repair() {
  const [reply, setReply] = useState('')
  return <Lab title="给按钮选一个监听函数">
    <div className="lesson-controls">
      <button type="button" onClick={() => setReply('浏览器会把按钮当作 this，阿橘的 count 没变。')}>a.like</button>
      <button type="button" onClick={() => setReply('注册时就执行了 a.like()，没有把函数留给点击事件。')}>a.like()</button>
      <button type="button" onClick={() => setReply('点击时才执行 a.like()，这次 this 是 a。')}>{'() => a.like()'}</button>
    </div>
    <p role="status">{reply}</p>
  </Lab>
}
