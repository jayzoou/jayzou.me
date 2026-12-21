import { useState } from 'react'
import { completeRule, conditions } from '../../../../lib/lab/codeLesson'
import { request } from '../../../../lib/lab/checkout'
import { percent } from '../../../../lib/lab/continuation'
import { Choices, Panel } from './Panel'
import s from './Workshop.module.css'

const alternatives = [['金额', '积分'], conditions, ['20', '30']]
const labels = ['比较什么', '怎么算够', '比多少']
const notes = [
  '冒号后面接什么？擦掉冒号呢？',
  '题目里写的是金额还是积分？换换看。',
  '两个符号只差一个等号。把「满」换掉呢？',
  '数字早就在题目里了。把题里的数换一个呢？',
  '练习里，判断条件写完就接分号。这台模型见到分号就停。',
]

export function Writing() {
  const [inputs, set] = useState([0, 0, 0])
  const [colon, punctuate] = useState(true)
  const [at, focus] = useState(0)
  return <Panel title="第 60 轮 · 写慢点" action="逐块看代码">{({ code }) => {
    const [field, term, amount] = inputs.map((n, i) => alternatives[i][n])
    const { frames, opening } = completeRule(code[60], term, field, amount, colon)
    const { prefix, word, attention } = frames[at]
    const top = attention.indexOf(Math.max(...attention))
    return <>
      <div className={s.inputs}>
        {alternatives.map((items, i) => <Choices key={i} label={labels[i]} items={items} value={inputs[i]} change={n => {
          set(inputs.map((v, j) => j === i ? n : v))
          focus(colon ? i + 1 : 0)
        }} />)}
      </div>
      <div className={s.sheet}>
        <div className={s.row}>
          <small>上文 · 取多少</small>
          <button type="button" onClick={() => { punctuate(!colon); focus(0) }}>
            {colon ? '擦掉冒号' : '补回冒号'}
          </button>
        </div>
        <div className={s.tokens}>
          {prefix.map((t, i) => <div key={i} data-top={top === i}>
            {t}<span><i style={{ width: 100 * attention[i] + '%' }} /></span>
            <small>{percent(attention[i])}</small>
          </div>)}
          {!colon && <div className={s.erased} aria-hidden="true">：</div>}
          {at === 0 && <div className={s.opening}>
            <small>起笔概率 · 只看两个候选</small>
            {opening.map(({ token, p }) => <div key={token} className={s.bar} data-accent={token === word}>
              <span>{token}</span><span><i style={{ width: 100 * p + '%' }} /></span><span>{percent(p)}</span>
            </div>)}
          </div>}
        </div>
        <div className={s.line} aria-live="polite">取最多的是「{prefix[top]}」。这一笔写了 <b>{word}</b></div>
        <div className={s.pen} role="group" aria-label="看哪一笔">
          {frames.map((f, i) => <button type="button" key={i} aria-pressed={at === i} data-later={at < i}
            onClick={() => focus(i)}>{f.word}</button>)}
        </div>
      </div>
      {frames.length > 1 ? <div className={s.row}>
        <small>第 {at + 1} / {frames.length} 笔 · 灰字还没写</small>
        <button type="button" className={s.primary} onClick={() => focus((at + 1) % frames.length)}>
          {at === frames.length - 1 ? '从头看' : '写下一块'}
        </button>
      </div> : <strong>只接了一个分号，停笔了。</strong>}
      <small>{colon ? notes[at] : '参数没动。换个数，再补回冒号看看。'}</small>
    </>
  }}</Panel>
}

const turns = [0, 5, 6, 8, 60]

export function Coach() {
  const [at, seek] = useState(1)
  const [reverse, swap] = useState(false)
  return <Panel title="同一张会员小票" action="教它试算">{({ assistant, swapped }) => {
    const w = (reverse ? swapped : assistant)[turns[at]]
    return <>
      <div className={s.row}>
        <span>给它看的示范</span>
        <button type="button" onClick={() => { swap(!reverse); seek(4) }}>{reverse ? '换回原示范' : '对调示范'}</button>
      </div>
      <div className={s.examples}>
        <small>讲讲 → {reverse ? '试算' : '说明'}</small>
        <small>跑跑 → {reverse ? '说明' : '试算'}</small>
      </div>
      <div className={s.sheet} aria-live="polite">
        <strong>会员 20 元 · 第一块写「试算」的概率</strong>
        {(['讲讲', '跑跑'] as const).map(task => {
          const { probability, text } = request(w, task)
          return <div key={task} className={s.line}>
            <div className={s.row}>{task}<b>{text}</b></div>
            <div className={s.chance}><span><i style={{ width: 100 * probability + '%' }} /></span>{percent(probability)}</div>
          </div>
        })}
      </div>
      <Choices label="看第几轮示范" items={turns.map(n => n ? n + ' 轮' : '练前')} value={at} change={seek} />
      <small>{at === 4 ? '同一张小票，把两种示范对调看看。' :
        at === 3 ? '两次都写了试算。再看看第 60 轮。' : '从第 5 轮到第 6 轮，哪句变了？第 8 轮呢？'}</small>
    </>
  }}</Panel>
}
