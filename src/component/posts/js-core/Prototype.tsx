import { useState } from 'react'
import { Choices, Lab, Results } from './Reading'

const properties = ['name', 'like', 'toString', 'missing'] as const

export function LookupChain() {
  const [key, setKey] = useState<typeof properties[number]>('like')
  const [likes, setLikes] = useState(0)
  const [own, setOwn] = useState(false)
  const [step, setStep] = useState(0)
  const methods = { like(this: { count: number }) { this.count++ } }
  const cat: { name: string; count: number; like: () => void } = Object.assign(Object.create(methods), { name: '阿橘', count: likes })
  if (own) Object.defineProperty(cat, 'like', { value: () => { cat.count += 2 } })
  const path: string[] = []
  let current: object | null = cat
  while (current !== null) {
    path.push(current === cat ? '阿橘自己' : current === methods ? 'catMethods' : 'Object.prototype')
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
        {own ? '删除自己的 like' : '添加自己的 like（一次加 2 赞）'}
      </button>
      <button type="button" onClick={() => setStep(0)}>从头查找</button>
    </div>
    <div className="js-chips">{path.map((label, i) => <span key={label} data-lit={i === step}>{label}</span>)}</div>
    {key === 'like' && <p>{own ? '阿橘自己的 like 每次加 2 赞。' : '原型上的 like 每次加 1 赞。'}</p>}
    {key === 'like' && <div className="js-between"><button disabled={!done} onClick={() => { cat.like(); setLikes(cat.count) }}>执行 a.like()</button>
      <span>阿橘 · {likes} 赞 芝麻 · 0 赞</span></div>}
    <p role="status">{path.slice(0, step + 1).join(' → ')} · {done
      ? current ? '在这里找到 ' + key : '查找结束，得到 undefined'
      : '这里没有 ' + key}</p>
  </Lab>
}

export function Comments() {
  const [shared, setShared] = useState(true)
  const [count, setCount] = useState(0)
  const prototype = { comments: [] as string[] }
  function createCat() {
    const cat = Object.create(prototype) as { comments: string[] }
    if (!shared) cat.comments = []
    return cat
  }
  const a = createCat()
  const b = createCat()
  for (let i = 0; i < count; i++) a.comments.push('红围巾真好看')
  return <Lab title="评论应该存在哪里？">
    <Choices label="数组位置" options={['原型上', '各自的实例上'] as const} value={shared ? '原型上' : '各自的实例上'}
      onChange={value => setShared(value === '原型上')} />
    <div className="lesson-controls">
      <button type="button" onClick={() => setCount(n => n + 1)}>给阿橘评论</button>
      <button type="button" onClick={() => setCount(0)}>清空评论</button>
    </div>
    <Results rows={[['阿橘', a.comments.length + ' 条'], ['芝麻', b.comments.length + ' 条'],
      ['a.comments === b.comments', String(a.comments === b.comments)]]} />
  </Lab>
}
