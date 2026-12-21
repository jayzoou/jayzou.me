import { useState } from 'react'
import { checkOrders, memberOrder } from '../../../../lib/lab/codeLesson'
import { applyProposal, compareReceipts, followUp } from '../../../../lib/lab/checkout'
import { Choices } from './Panel'
import s from './Workshop.module.css'

const amounts = [9, 10, 15, 19, 21]

export function SameTotal({ draft, weights }: { draft: string[]; weights: Float64Array }) {
  const [step, show] = useState(0)
  const bills = compareReceipts(weights, draft)
  const tried = step === 2
  return <>
    <div className={s.sheet}>
      <small>三张会员单 · 第 60 轮的小助手只收到</small>
      <div className={s.path}>{bills[0].input.map(t => <span key={t}>{t}</span>)}</div>
      <div className={s.line}>三回都答 <b>{bills[0].response}</b></div>
    </div>
    <div className={s.bills} aria-live="polite">
      {bills.map(({ order, limit, operator, actual, newLimit, after }, i) =>
        <div key={i}>
          <strong>{'甲乙丙'[i]}</strong>
          <div>
            {step === 0 ? <span className={s.masked}>买了多少？</span> :
              <span>{order.amount} {operator} <b>{tried ? newLimit : limit}</b>？</span>}
            <small>{step === 0 ? '免配送费条件已盖住' : '应收 ' + order.expected + ' 元'}</small>
          </div>
          <div>
            <span>{actual} 元{tried && <> → <b>{after} 元</b></>}</span>
            <small>{!tried ? '实收' : after !== order.expected ? '还缺等号' : actual === after ? '本来就对' : '修好了'}</small>
          </div>
        </div>)}
    </div>
    <small>{['哪几张多收了钱？', '鱼钱够免配送费吗？只把门槛改成 20，能修好哪张？',
      '乙从 50 改成了 20。甲还得补个等号。丙呢，买了 19 元，本来就不够免。'][step]}</small>
    <button type="button" className={s.primary} onClick={() => show((step + 1) % 3)}>
      {['揭开金额和程序', '照它说的改，再算三张', '重新盖住'][step]}
    </button>
  </>
}

export function Trial({ draft, assistant }: { draft: string[]; assistant: Float64Array[] }) {
  const [choice, pick] = useState(-1)
  const order = choice < 0 ? null : memberOrder(amounts[choice])
  const original = checkOrders(draft)
  const member = original?.find(r => r.member)
  if (!original || !member) return <span>原稿没能算出会员这张小票。</span>
  const fixes = [24, 60].map(round => {
    const amended = applyProposal(draft, followUp(assistant[round], member.actual))
    const results = amended && checkOrders(amended)
    const fifth = amended && order ? checkOrders(amended, [order])?.[0] : null
    return { round, limit: amended?.[3], results, fifth, passed: results?.filter(r => r.actual === r.expected).length }
  })
  const different = fixes[0].fifth?.actual !== fixes[1].fifth?.actual

  return <>
    <div>
      <div>芝麻是会员，买多少钱的冷冻鲜鱼？</div>
      <small>满 20 元免配送费，冰袋另收 5 元。</small>
    </div>
    <Choices label="第五张小票的鱼钱" items={amounts.map(n => n + ' 元')} value={choice} change={pick} />
    <div className={s.sheet} role="status">
      <div className={s.row}>
        <strong>{order ? '鱼钱 ' + order.amount + ' 元' : '同一张小票'}</strong>
        <span>{order ? '应收运费 ' + order.expected + ' 元' : '两份程序一起算'}</span>
      </div>
      <table className={s.trial} aria-label="两份程序试算运费">
        <thead><tr><th>会员门槛</th><th>原来四张</th><th>这张实收</th></tr></thead>
        <tbody>{fixes.map(({ round, limit, passed, fifth }) =>
          <tr key={round}>
            <th scope="row">满 {limit} 元</th>
            <td>{passed} / {original.length}</td>
            <td>{fifth ? <strong data-miss={fifth.actual !== fifth.expected}>
              {fifth.actual === fifth.expected ? '✓' : '✗'} {fifth.actual} 元
            </strong> : '—'}</td>
          </tr>)}</tbody>
      </table>
      <div className={s.hint}>{!order ? '挑个数，看看哪份程序会收错钱。' :
        different ? '够了 10 元，还没到 20 元。门槛写 10，少收了 6 元配送费。' :
          order.expected === 5 ? '两个门槛都够了，都只收冰袋钱。少买点呢？' :
            '两个门槛都没够着，都要收配送费。多买点呢？'}</div>
    </div>
    <details className={s.math}>
      <summary>翻翻原来的四张小票</summary>
      <small>运费按元算。原稿的会员门槛是 {draft[3]} 元。</small>
      <table className={s.trial} aria-label="原来四张小票的运费">
        <thead><tr><th>小票</th><th>应收</th><th>原稿</th>
          {fixes.map(f => <th key={f.round}>改 {f.limit}</th>)}</tr></thead>
        <tbody>{original.map((r, i) =>
          <tr key={i}>
            <th scope="row">{r.member ? '会员' : '普通'} {r.amount} · {r.frozen ? '鱼' : '猫粮'}</th>
            <td>{r.expected}</td>
            <td data-miss={r.actual !== r.expected}>{r.actual}</td>
            {fixes.map(f => <td key={f.round}>{f.results?.[i].actual}</td>)}
          </tr>)}</tbody>
      </table>
    </details>
  </>
}
