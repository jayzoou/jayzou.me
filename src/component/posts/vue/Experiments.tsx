import { useState } from 'react'
import examples from 'virtual:vue-examples'
import { Choices, Lab, Quantity } from './Controls'

export function Manual() {
  const [mode, setMode] = useState(0)
  const [n, change] = useState(1)
  const [fixed, fix] = useState(false)
  const stale = !mode && !fixed && n > 1
  return <Lab title="手动同步和声明式渲染">
    <Choices label="更新方式" options={['手动改页面', '交给 Vue']} change={setMode} value={mode} />
    <div className="vl-row"><b>阿橘汽水</b><Quantity value={n} change={change} /></div>
    <div className="vl-stats">
      <div data-stale={stale}><small>小计</small>¥{stale ? 12 : 12 * n}</div>
      <div><small>满 3 罐免运费</small>{n >= 3 ? '已免运费' : '还差 ' + (3 - n) + ' 罐'}</div>
      <div><small>结算件数</small>{n} 件</div>
    </div>
    <div className="vl-note" aria-live="polite">{mode ? '只改 quantity。小计、免运费提示和件数都按它计算。' :
      stale ? '小计还停在 ¥12。我们漏写了一行，试着补上它。' :
        fixed ? '补上了。以后再加一个显示总价的地方，还要记得一起改。' : '试试买到 3 罐。下面有一处忘了跟着改。'}</div>
    {!mode && <button aria-pressed={fixed} onClick={() => fix(!fixed)}>{fixed ? '撤掉小计更新' : '补上小计更新'}</button>}
  </Lab>
}

const products = { quantity: '数量', price: '原价', sale: '特价', name: '昵称' }
type Field = keyof typeof products
const fields = Object.keys(products) as Field[]
const initial = { quantity: 1, price: 12, sale: 9, name: '阿橘' }
export function Dependencies() {
  const [data, write] = useState(initial)
  const [paused, pause] = useState(false)
  const [view, render] = useState(initial)
  const [sale, discount] = useState(0)
  const [last, mark] = useState<Field>()
  const price = sale ? 'sale' : 'price'
  const total = (order: typeof initial) => order.quantity * order[price]
  const reads = (key: Field) => key === 'quantity' || key === price
  function change(key: Field) {
    const next = key === 'name' ? { ...data, name: data.name === '阿橘' ? '小满' : '阿橘' }
      : { ...data, [key]: data[key] + 1 }
    write(next)
    mark(key)
    if (!paused) render(next)
  }
  return <Lab title="小计的依赖关系">
    <Choices label="计价方式" value={sale} change={v => { discount(v); mark(undefined) }} options={['按原价算', '按特价算']} />
    <div className="vl-deps">
      {fields.map(key => <button key={key} data-read={reads(key)} aria-pressed={last === key} onClick={() => change(key)}>
        {products[key]}{key === 'name' ? ' ↻' : ' ＋'}<b>{data[key]}</b>
      </button>)}
    </div>
    <div className="vl-trace">{paused ? '通知已断开 ×' : '数量 × ' + products[price] + ' ↓'}</div>
    <div className="vl-stats">
      <div data-stale={total(data) !== total(view)}><small>页面小计</small>¥{total(view)}</div>
      <div data-stale={view.name !== data.name}><small>页面问候</small>你好，{view.name}</div>
    </div>
    <div className="vl-note" aria-live="polite">{paused ? '现在的数据应显示 ¥' + total(data) + '。试着修改数量，再恢复通知。' :
      last ? products[last] + '变了。' + (reads(last) ? '小计读过这个值，需要重新计算。' :
        last === 'name' ? '只有问候用到昵称，小计不用重算。' : '当前用的是' + products[price] + '，小计没有订阅这个价格。') :
        '这次算小计用的是数量和' + products[price] + '。点一下' + (sale ? '原价' : '特价') + '试试。'}</div>
    <button aria-pressed={paused} onClick={() => { pause(!paused); render(data); mark(undefined) }}>{paused ? '恢复通知' : '断开通知'}</button>
  </Lab>
}

export function Compiler() {
  const [dynamic, toggle] = useState(0)
  const [selected, select] = useState(1)
  const variable = selected || dynamic
  const expr = selected ? 'total' : 'name'
  const tag = selected ? 'span' : 'b'
  return <Lab title="模板编译">
    <Choices label="商品名来源" options={['写死商品名', '从数据读取']} value={dynamic} change={i => { toggle(i); select(0) }} />
    <small>Order.vue · 点选模板中的一段</small>
    <div className="vl-code">
      <button aria-pressed={!selected} onClick={() => select(0)}>{dynamic ? '<b>{{ name }}</b>' : '<b>阿橘汽水</b>'}</button>
      <button aria-pressed={!!selected} onClick={() => select(1)}>{'<span>¥{{ total }}</span>'}</button>
    </div>
    <div className="vl-steps" aria-live="polite">
      <div><small>解析 · AST</small>{tag} 元素 → {variable ? (selected ? '文字 ¥ 和插值 total' : '插值 name') : '文字「阿橘汽水」'}</div>
      <div><small>转换 · 标记</small>{variable ? '文字可能改变，标记 TEXT' : '内容固定，可以缓存这个节点'}</div>
      <div><small>生成 · render 简写</small><samp>{'h("' + tag + '", ' + (variable ? (selected ? '"¥" + ' : '') + expr : '"阿橘汽水"') + ')'}</samp></div>
    </div>
    <details><summary>查看 Vue 编译器的实际输出</summary><pre>{examples[dynamic]}</pre></details>
  </Lab>
}

export function Patch() {
  const [mode, setMode] = useState(0)
  const [n, change] = useState(1)
  const [part, select] = useState(2)
  const label = ['商品名', '数量', '小计'][part]
  const rows = (q: number) => ['阿橘汽水', q + ' 罐', '¥' + q * 12]
  const [before, remember] = useState(n)
  function description(q: number) {
    return rows(q).map((text, i) => {
      const tag = i ? 'span' : 'b'
      const value = [text, '{ type: "' + tag + '", children: "' + text + '" }', '<' + tag + '>' + text + '</' + tag + '>'][mode]
      return <button key={i} data-change={q !== before && i > 0} aria-pressed={part === i} onClick={() => select(i)}>{value}</button>
    })
  }
  return <Lab title="对比两次渲染">
    <small>同一行商品的三种表示 · 简化示意</small>
    <Choices label="观察对象" options={['商品卡', 'VNode', '真实 DOM']} value={mode} change={setMode} />
    <div className="vl-row"><b>每罐 ¥12</b><Quantity value={n} change={v => { remember(n); change(v) }} /></div>
    <div className="vl-diff" data-code={mode > 0}>
      <small>上一次</small>{description(before)}
      <small>这一次</small>{description(n)}
    </div>
    <div className="vl-note">{before === n ? '加一罐，看看哪两处文字变了。点一处可以对照前后。' :
      part === 0 ? '商品名没变，原来的元素和文字都能继续用。' : label + '从 ' + rows(before)[part] + ' 变为 ' + rows(n)[part] + '。保留 span 元素，只更新文字。'}</div>
  </Lab>
}
