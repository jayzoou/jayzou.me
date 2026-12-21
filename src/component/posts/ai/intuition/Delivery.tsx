import { useState } from 'react'
import { orders, runOrder, type ShippingProgram } from '../../../../lib/lab/shipping'
import s from './Intuition.module.css'

export function TestOrders({ program, totals }: { program: ShippingProgram; totals: readonly number[] }) {
  const results = orders.map(order => runOrder(program, order))
  const firstMiss = results.findIndex((result, i) => result.total !== totals[i])
  const [index, pick] = useState(firstMiss < 0 || results[1].total !== totals[1] ? 1 : firstMiss)
  const passed = results.filter((r, i) => r.total === totals[i]).length
  const { amount, member, frozen } = orders[index]
  const { limit, threshold, shipping, cold, added, total } = results[index]
  const diff = total - totals[index]
  return <div className={s.tests} role="region" aria-label="四张订单的运行结果">
    <div className={s.result} role="status">
      <b>通过 {passed} / 4</b>
      <span>{member ? '会员' : '普通'} {amount} 元 · {frozen ? '鱼' : '猫粮'}</span>
      <span>{diff ? (diff > 0 ? '多' : '少') + '收 ' + Math.abs(diff) + ' 元' :
        passed === orders.length ? '正好 ' + total + ' 元' : '这单没测出差别'}</span>
    </div>
    <div className={s.receiptRows}>
      <div><span>点一张看怎么算</span><span>应收</span><span>实收</span></div>
      {orders.map((order, i) => <button type="button" key={i} aria-pressed={index === i} onClick={() => pick(i)}>
        <span>{order.member ? '会员' : '普通'} {order.amount} 元 · {order.frozen ? '鱼' : '猫粮'}</span>
        <span>{totals[i]}</span>
        <b data-miss={results[i].total !== totals[i]}>{results[i].total === totals[i] ? '✓' : '✗'} {results[i].total}</b>
      </button>)}
    </div>
    <ol className={s.run} aria-live="polite">
      <li>{member ? '会员' : '普通顾客'}，{program.name}取 {limit}。</li>
      <li>{program.compareWith === 'variable' ? '' : '没用' + program.name + '。'}{amount} {program.strict ? '>' : '≥'} {threshold} {shipping ? '不成立' : '成立'}，配送费 {shipping} 元。</li>
      <li>{frozen ? '有' : '没有'}冷冻鲜鱼，冷链费 {cold} 元。</li>
      <li>配送费 ＋ {program.add}，{shipping} ＋ {added} = <b>{total} 元</b>。</li>
    </ol>
  </div>
}
