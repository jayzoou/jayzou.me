import { useState } from 'react'
import Experiment, { type ExperimentRows, type ExperimentStage, type ExperimentStep } from './Experiment'

type Tea = { getName: () => string; getPrice: () => number }
const prices = { 珍珠: 2, 椰果: 3, 布丁: 4 }
type Topping = keyof typeof prices
const toppings: Topping[] = ['珍珠', '椰果', '布丁']
const base: Tea = { getName: () => '原味奶茶', getPrice: () => 10 }
function add(tea: Tea, topping: Topping): Tea {
  return {
    getName: () => tea.getName() + ' + ' + topping,
    getPrice: () => tea.getPrice() + prices[topping],
  }
}

const first: readonly ExperimentStep<Topping>[] = [{ label: '加珍珠', action: '珍珠' }]
const changed: readonly ExperimentStep<Topping>[] = [
  ...first, { label: '加椰果', action: '椰果' }, { label: '再加一份珍珠', action: '珍珠' },
]
const menu = new Map([['', 10], ['珍珠', 12], ['椰果', 13], ['珍珠、椰果', 15]])

function describe(actions: readonly Topping[], wrapped: boolean): ExperimentRows {
  const tea = actions.reduce(add, base)
  const price = wrapped ? tea.getPrice() : menu.get(actions.join('、'))
  return [['点单', tea.getName()], ['总价', price === undefined ? '菜单上没有这个组合' : price + ' 元']]
}

export default function TeaExperiment({ stage }: { stage: ExperimentStage }) {
  return <Experiment label="奶茶点单" steps={stage === 'initial' ? first : changed} compareBy="总价"
    before={actions => describe(actions, false)}
    after={stage === 'compare' ? actions => describe(actions, true) : undefined} />
}

export function TeaOrder() {
  const [items, setItems] = useState<Topping[]>([])
  const tea = items.reduce(add, base)
  return <section className="lesson-panel" aria-label="自己配一杯">
    <div className="lesson-controls">
      {toppings.map(item => <button type="button" key={item} disabled={items.length >= 10}
        onClick={() => setItems(current => [...current, item])}>加{item}（{prices[item]} 元）</button>)}
      <button type="button" onClick={() => setItems([])}>重新点单</button>
    </div>
    <p role="status">{tea.getName()}，共 {tea.getPrice()} 元，包了 {items.length} 层{items.length >= 10 && '（这杯装满了）'}</p>
  </section>
}
