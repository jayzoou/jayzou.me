import { useState } from 'react'

const CAP = 3

function CacheModel({ lru, showReread }: { lru: boolean; showReread: boolean }) {
  const [cache, setCache] = useState<string[]>([])
  const [evicted, setEvicted] = useState('—')
  const [reads, setReads] = useState<Record<string, string>>({})

  const put = (key: string) => {
    if (cache.includes(key)) {
      if (lru) setCache([...cache.filter(x => x !== key), key])
      return
    }
    let next = cache
    if (next.length >= CAP) {
      setEvicted(next[0])
      next = next.slice(1)
    }
    setCache([...next, key])
  }
  const get = (label: string, key: string) => {
    const hit = cache.includes(key)
    setReads({ ...reads, [label]: hit ? '命中' : '未命中' })
    if (hit && lru) setCache([...cache.filter(x => x !== key), key])
  }

  return <>
    <div className="lesson-controls">
      {['A', 'B', 'C', 'D'].map(key =>
        <button type="button" key={key} onClick={() => put(key)}>存 {key}</button>)}
      <button type="button" onClick={() => get('读 A', 'A')}>读 A</button>
      {showReread && <button type="button" onClick={() => get('再读 A', 'A')}>再读 A</button>}
    </div>
    <dl>
      <div className="lesson-experiment-primary"><dt>缓存（旧 → 新）</dt><dd>{cache.join('、') || '空'}</dd></div>
      <div><dt>最近逐出</dt><dd>{evicted}</dd></div>
      <div><dt>读 A</dt><dd>{reads['读 A'] ?? '—'}</dd></div>
      {showReread && <div><dt>再读 A</dt><dd>{reads['再读 A'] ?? '—'}</dd></div>}
    </dl>
  </>
}

export default function LruCache({ stage }: { stage: 'initial' | 'challenge' | 'compare' }) {
  return <section className="lesson-panel lesson-experiment" aria-label="LRU 缓存">
    <p>商品详情缓存，容量 3。依次存 A、B、C，读 A，再存 D{stage === 'initial' ? '。看谁被逐出。' : '，然后再读 A。看刚用过的 A 还在不在。'}</p>
    {stage === 'compare' ? <div className="lesson-trace">
      <div role="group" aria-label="改写前">
        <strong>改写前：按插入顺序逐出</strong>
        <CacheModel lru={false} showReread />
      </div>
      <div role="group" aria-label="改写后">
        <strong>改写后：按最近使用逐出</strong>
        <CacheModel lru showReread />
      </div>
    </div> : <CacheModel lru={false} showReread={stage !== 'initial'} />}
  </section>
}