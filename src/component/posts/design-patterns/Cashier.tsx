import { useState, type ReactNode } from 'react'
import { Diff, Metrics, Panel, Pick, Replay } from './Bench'

type Order = { subtotal: number; kg: number; km: number }
const rules = {
  普通配送: ({ subtotal }: Order) => subtotal >= 100 ? 0 : 6,
  加急配送: ({ kg }: Order) => 12 + 4 * (kg - 1),
  到店自提: () => 0,
  同城配送: ({ km }: Order) => 5 + Math.max(0, km - 3) * 2,
}
type Delivery = keyof typeof rules
const standard: Delivery[] = ['普通配送', '加急配送', '到店自提']
const toppings = { 珍珠: 2, 椰果: 3, 布丁: 4, 奶盖: 5 }
type Topping = keyof typeof toppings
type Tea = { name: string; price: () => number }
const original: Tea = { name: '原味奶茶', price: () => 10 }
function add(tea: Tea, topping: Topping): Tea {
  return { name: tea.name + ' + ' + topping, price: () => tea.price() + toppings[topping] }
}

function Range({ label, unit, min, max, value, onChange }: {
  label: string; unit: string; min: number; max: number; value: number; onChange: (n: number) => void
}) {
  return <label className="dp-range">{label}
    <input aria-label={label} type="range" min={min} max={max} value={value} onChange={e => onChange(e.target.valueAsNumber)} />
    <b>{value} {unit}</b>
  </label>
}

export function Cashier({ children }: { children: ReactNode }) {
  const [delivery, select] = useState<Delivery>('普通配送')
  const [local, unlock] = useState(false)
  const [other, setOther] = useState(70)
  const [kg, weight] = useState(2)
  const [km, distance] = useState(5)
  const [items, mix] = useState<Topping[]>([])
  const tea = items.reduce(add, original)
  const subtotal = other + tea.price()
  const fee = rules[delivery]({ subtotal, kg, km })
  const options: Delivery[] = local ? [...standard, '同城配送'] : standard
  const nodes = ['原味', ...items]
  const frames = nodes.map((_, i) => {
    const n = items.slice(0, i).reduce(add, original).price()
    return { nodes, active: i, note: i ? nodes[i] + ' 加 ' + toppings[items[i - 1]] + ' 元，当前 ' + n + ' 元。' : '从最里面的原味奶茶开始，10 元。' }
  })
  const summary = <Metrics items={[[ '商品小计', '¥' + subtotal ], ['运费', '¥' + fee], ['应付', '¥' + (subtotal + fee)]]} />
  return <>
    <Panel name="配送账单" group={1}>
      <div className="dp-between"><strong>订单 A · 含一杯奶茶</strong>
        <button onClick={() => { setOther(70); weight(2); distance(5); select('普通配送'); unlock(false); mix([]) }}>重置订单</button></div>
      <Range label="商品小计" unit="元" min={tea.price()} max={190 + tea.price()} value={subtotal} onChange={n => setOther(n - tea.price())} />
      {delivery === '同城配送' ? <Range label="配送路程" min={1} max={20} unit="公里" value={km} onChange={distance} /> :
        <Range label="配送重量" min={1} max={10} unit="公斤" value={kg} onChange={weight} />}
      <Pick label="配送方式" options={options} selected={delivery} onPick={select} />
      <div className="dp-code">{options.map((name, i) => <div key={name} data-active={delivery === name}>
        {name} {['满 100 免运费，否则 6 元', '首公斤 12 元，续重每公斤 4 元', '免运费', '3 公里内 5 元，超出每公里 2 元'][i]}
      </div>)}</div>
      <div aria-live="polite">{summary}</div>
      {!local ? <button onClick={() => { unlock(true); select('同城配送') }}>＋ 新增同城配送</button> :
        <Diff before={<>在结账函数里加一段 <mark>if (同城)</mark></>} after={<>只加一条 <mark>同城规则</mark>，结账仍按配送方式调用。</>}/>}
    </Panel>
    {children}
    <Panel name="自己配一杯" group={1}>
      <div className="dp-between"><strong>订单 A · 原味奶茶</strong><b>¥{tea.price()}</b></div>
      <div className="dp-row dp-toppings">{(Object.keys(toppings) as Topping[]).map(t =>
        <button key={t} disabled={items.length >= 6} onClick={() => mix([...items, t])}>＋{t} {toppings[t]} 元</button>)}</div>
      <div className="dp-tea">
        <div className="dp-glass" aria-hidden="true"><span>{items.map((t, i) => <i key={i} data-topping={t} />)}</span></div>
        <div className="dp-layers">{items.reduce<ReactNode>((layer, t) =>
          <div>{t} +{toppings[t]}{layer}</div>, <strong>原味 10</strong>)}</div>
      </div>
      <div className="dp-note" role="status">{tea.name}，共 {tea.price()} 元{items.length === 6 && '。这杯装满啦。'}</div>
      <div className="dp-row">
        <button disabled={!items.length} onClick={() => mix(items.slice(0, -1))}>撤销一份</button>
        <button onClick={() => mix([])}>重新点单</button>
      </div>
      {!!items.length && <Replay key={items.join()} frames={frames} label="回放算价" />}
      <details><summary>把奶茶放回同一笔订单</summary>
        <p>其他商品 {other} 元，奶茶 {tea.price()} 元。换个配送方式，刚才加的小料仍在。</p>
        <Pick label="这笔订单的配送方式" options={options} selected={delivery} onPick={select} />
        {summary}
      </details>
    </Panel>
  </>
}
