import { useState } from 'react'
import { KeyRound, Ticket, ArrowRight } from 'lucide-react'
import { Experiment } from '../../js-core/Reading'
import s from './Intuition.module.css'

export function Relay() {
  const [key, choose] = useState(false)
  const [step, advance] = useState(0)
  const thing = key ? '钥匙' : '电影票'
  const Icon = key ? KeyRound : Ticket
  const sender = key ? '奶糖' : '阿橘'
  const explanations = [
    '小白只知道从芝麻那儿拿。芝麻手里是什么？',
    '芝麻查到了。小白这一轮读到的还是芝麻上一轮的空格。',
    '小白读到芝麻刚填的「' + thing + '」。改一下来源，看看结果怎么变。',
  ]
  return <Experiment>
    <section className={'lesson-panel ' + s.lab} aria-label="一层能传多远">
      <div className={s.header}><b>小白拿到什么？</b><small>传话示意 · 每轮只读上一行</small></div>
      <div role="group" aria-label="芝麻从谁那里接" className={s.row}>
        <span>芝麻从谁那里接？</span>
        {['阿橘', '奶糖'].map((name, i) => <button type="button" key={name} aria-pressed={name === sender}
          onClick={() => { choose(i === 1); advance(0) }}>{name}</button>)}
      </div>
      <div className={s.relay}>
        <span>{sender}</span><ArrowRight size={16}/><span>芝麻</span><ArrowRight size={16}/><span>小白</span>
        {[0, 1, 2].map(row => <div key={row} data-current={row === step}>
          {[0, 1, 2].map(col => <span key={col} data-new={col === row && row === step}>
            {row > step ? '·' : col > row ? '？' : <><Icon size={17} aria-hidden />{thing}</>}
          </span>)}
        </div>)}
      </div>
      <div role="status">{explanations[step]}</div>
      <div className={s.tabs}>
        <button type="button" disabled={!step} onClick={() => advance(0)}>重来</button>
        <button type="button" disabled={step === 2} onClick={() => advance(step + 1)}>
          {step === 2 ? '两轮传完了' : '传第' + (step ? '二' : '一') + '轮'}
        </button>
      </div>
    </section>
  </Experiment>
}
