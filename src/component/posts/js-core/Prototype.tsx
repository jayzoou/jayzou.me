import { useState } from 'react'
import { Choices, Lab, Results } from './Reading'

const properties = ['title', 'like', 'toString', 'missing'] as const

export function LookupChain() {
  const [key, setKey] = useState<typeof properties[number]>('like')
  const [likes, setLikes] = useState(0)
  const [own, setOwn] = useState(false)
  const [step, setStep] = useState(0)
  const methods = { like(this: { count: number }) { this.count++ } }
  const article: { title: string; count: number; like: () => void } = Object.assign(Object.create(methods), { title: '英语语法', count: likes })
  if (own) Object.defineProperty(article, 'like', { value: () => { article.count += 2 } })
  const path: string[] = []
  let current: object | null = article
  while (current !== null) {
    path.push(current === article ? '文章自身' : current === methods ? 'articleMethods' : 'Object.prototype')
    if (Object.prototype.hasOwnProperty.call(current, key)) break
    current = Object.getPrototypeOf(current)
  }
  if (current === null) path.push('null')
  const done = step >= path.length - 1
  return <Lab title="沿着原型链找属性">
    <Choices label="查找" options={properties} value={key} onChange={value => { setKey(value); setStep(0) }} />
    <div className="lesson-controls">
      <button type="button" onClick={() => setStep(n => n + 1)} disabled={done}>向上找一层</button>
      <button type="button" onClick={() => { setKey('like'); setOwn(!own); setStep(0) }}>
        {own ? '删除自己的 like' : '添加自己的 like'}
      </button>
      <button type="button" onClick={() => setStep(0)}>从头查找</button>
    </div>
    <div className="js-chips">{path.map((label, i) => <span key={label} data-lit={i === step}>{label}</span>)}</div>
    {key === 'like' && <div className="js-between"><button disabled={!done} onClick={() => { article.like(); setLikes(article.count) }}>执行 a.like()</button>
      <span>A · {likes} 赞 B · 0 赞</span></div>}
    <p role="status">{path.slice(0, step + 1).join(' → ')} · {done
      ? current ? '在这里找到 ' + key : '查找结束，得到 undefined'
      : '这里没有 ' + key}</p>
  </Lab>
}

export function Comments() {
  const [shared, setShared] = useState(true)
  const [count, setCount] = useState(0)
  const prototype = { comments: [] as string[] }
  function createArticle() {
    const article = Object.create(prototype) as { comments: string[] }
    if (!shared) article.comments = []
    return article
  }
  const a = createArticle()
  const b = createArticle()
  for (let i = 0; i < count; i++) a.comments.push('好文')
  return <Lab title="评论应该存在哪里？">
    <Choices label="数组位置" options={['原型上', '各自的实例上'] as const} value={shared ? '原型上' : '各自的实例上'}
      onChange={value => setShared(value === '原型上')} />
    <div className="lesson-controls">
      <button type="button" onClick={() => setCount(n => n + 1)}>给文章 A 评论</button>
      <button type="button" onClick={() => setCount(0)}>清空评论</button>
    </div>
    <Results rows={[['文章 A', a.comments.length + ' 条'], ['文章 B', b.comments.length + ' 条'],
      ['a.comments === b.comments', String(a.comments === b.comments)]]} />
  </Lab>
}
