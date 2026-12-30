import { useState } from 'react'
import { cats, counterModes, replayAlbum, strategies, type AlbumEvent } from '../../../shared/ai/likeLab'
import { compareLikes, type LikePair } from '../../../shared/ai/likeReview'
import { verifications } from '../../../shared/ai/activities'
import s from './Verification.module.css'

export function LikeExperiment({ pair, toggle }: { pair: LikePair; toggle: () => void }) {
  const { counts, steps } = compareLikes(pair)
  const { fixed } = verifications[pair.id]
  const modes = pair.id === 'counter' ? counterModes : strategies
  return <div className={s.lab}>
    <div className={s.row} role="group" aria-label="写法">
      {modes.map(mode => <button key={mode} type="button" aria-pressed={pair.current === mode}
        onClick={() => { if (mode !== pair.current) toggle() }}>{mode}</button>)}
    </div>
    <div className={s.steps}>{steps.join(' → ')}</div>
    <div className={s.cats} role="status">
      {(['A', 'B'] as const).map(id => <div key={id} data-up={fixed[id] !== counts[id]}>
        {cats[id]}<strong>{fixed[id]} → {counts[id]} 赞</strong>
      </div>)}
    </div>
    <small>切换写法会从初值重放，不会改变原文里的赞数。</small>
  </div>
}

const orders = [
  { label: '不翻页', events: ['like', 'reply'] },
  { label: '先回复再翻页', events: ['like', 'reply', 'B'] },
] satisfies { label: string; events: AlbumEvent[] }[]

export function AlbumChallenge() {
  const [order, select] = useState(orders[0]!)
  const [guess, predict] = useState('')
  const [answer, reveal] = useState('')
  return <section className={s.practice} aria-label="换个顺序预测">
    <strong>换个顺序，赞会给谁？</strong>
    <div className={s.row}>
      {orders.map(item => <button type="button" key={item.label} aria-pressed={order === item}
        onClick={() => { select(item); predict(''); reveal('') }}>{item.label}</button>)}
    </div>
    <span>用「回复时再看」。赞阿橘 → 收到回复{order === orders[1] && ' → 翻到芝麻'}。</span>
    <div className={s.row}>
      {Object.values(cats).map(name => <button type="button" key={name} aria-pressed={guess === name}
        onClick={() => { predict(name); reveal('') }}>{name}</button>)}
      <button type="button" className={s.primary} disabled={!guess || !!answer} onClick={() => {
        const { target, counts } = replayAlbum('回复时再看', order.events)
        reveal((guess === cats[target] ? '预测正确' : '再看回复时刻') + '。回复时还在看' + cats[target] +
          '，阿橘 ' + counts.A + ' 赞，芝麻 ' + counts.B + ' 赞。' + (order === orders[1] ? '之后翻页不会改写已收到的赞。' : '点赞和回复时看到的是同一只猫。'))
      }}>核对预测</button>
    </div>
    {answer && <div role="status">{answer}</div>}
  </section>
}
