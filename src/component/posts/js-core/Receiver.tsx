import { useState } from 'react'
import { Lab, Results } from './Reading'

function createArticles() {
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
      ['like.call(a)', () => like.call(a)],
      ['like.call(b)', () => like.call(b)],
      ['like.apply(b, [2])', () => like.apply(b, [2])],
      ['bound.call(b)', () => bound.call(b)],
    ] as const,
  }
}

export function Receiver() {
  const [articles] = useState(createArticles)
  const [last, setLast] = useState('选一种调用方式')
  const [counts, setCounts] = useState([0, 0])
  function invoke(label: string, call: () => void) {
    const { a, b } = articles
    try {
      call()
      setLast(label + ' → this 指向 ' + (a.count !== counts[0] ? 'a' : 'b'))
      setCounts([a.count, b.count])
    } catch (error) {
      setLast(label + ' → ' + String(error))
    }
  }
  return <Lab title="这次给哪篇文章点赞？">
    <p>这里的 bound 是 like.bind(a)。</p>
    <div className="lesson-controls">
      {articles.calls.map(([label, call]) =>
        <button type="button" key={label} onClick={() => invoke(label, call)}>{label}</button>)}
      <button type="button" onClick={() => {
        articles.a.count = articles.b.count = 0
        setCounts([0, 0])
        setLast('选一种调用方式')
      }}>重置</button>
    </div>
    <p role="status">{last}</p>
    <Results rows={[['文章 a', counts[0] + ' 赞'], ['文章 b', counts[1] + ' 赞']]} />
  </Lab>
}

export function Repair() {
  const [reply, setReply] = useState('')
  return <Lab title="给按钮选一个监听函数">
    <div className="lesson-controls">
      <button type="button" onClick={() => setReply('浏览器会把按钮当作 this，文章的 count 没变。')}>a.like</button>
      <button type="button" onClick={() => setReply('注册时就执行了 a.like()，没有把函数留给点击事件。')}>a.like()</button>
      <button type="button" onClick={() => setReply('正确。点击时才执行 a.like()，这次 this 是 a。')}>{'() => a.like()'}</button>
    </div>
    <p role="status">{reply}</p>
  </Lab>
}
