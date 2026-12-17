import { useState } from 'react'
import { Package, ShoppingCart, Store } from 'lucide-react'
import { Panel, Diff, Pick, Metrics } from './Bench'
import { MapLink } from './Map'
import { adapt, sources, vendors, money } from './products'

function Mug({ mint = false }: { mint?: boolean }) {
  const glaze = mint ? '#83cfb7' : '#ffb760'
  return <svg viewBox="0 0 140 102" className="dp-mug" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
    <ellipse cx="71" cy="91" rx="53" ry="6" fill="#131411" opacity=".65"/>
    <path d="M47 21c-9-9 6-9 0-17m14 15c-6-6 6-9 1-16m14 18c-6-7 5-10 2-14" stroke="#efe0b2" strokeWidth="2.4" opacity=".73"/>
    <g stroke="#523723" strokeWidth="2">
      <path d="M94 37c41-16 40 38-2 40l-3-10c27-2 31-28 5-19Z" fill={glaze}/>
      <path d="M24 31Q26 83 37 87Q62 96 86 87Q96 82 100 31Z" fill={glaze}/>
      <path d="M28 57q8 29 35 28t31-28l-5 24q-4 10-27 10t-28-9Z" stroke="none" fill="#67300d" opacity=".13"/>
      <path d="M30 44l2 13" stroke="#fff2d6" strokeWidth="3"/>
      <ellipse cx="62" cy="31" rx="38" ry="8" fill="#fff4de"/>
      <ellipse cx="62" cy="32" rx="31" ry="4.6" fill="#8d5134"/>
      <path d="M43 64l1-17 10 7q7-3 15 0l10-7 1 17q0 15-18 15T43 64Z" fill="#fff5d8"/>
      <path d="M53 64h.2m17 0h.2" strokeWidth="3.7"/>
      <path d="M57 69q3 3 5-1 2 4 5 1M61 66h2m-25-1 7 2m-6 5 6-2m40-5-7 2m6 5-6-2"/>
      <path d="M59 55v3m6-3v3" stroke={glaze} strokeWidth="3"/>
    </g>
    <path d="M10 42h9m-4-5v10m98-26h9m-5-5v10" stroke="#ffe39d" strokeWidth="2"/>
  </svg>
}

const pages = ['商品页', '购物车', '收藏夹', '订单页']
type Fix = 'old' | 'broken' | 'partial' | 'scattered' | 'central'
export function Opening() {
  const [stage, set] = useState<Fix>('old')
  const [again, change] = useState(false)
  const done = stage === 'central' || stage === 'scattered'
  const vendor = stage === 'old' ? '旧接口' : again ? '第三方接口' : '新接口'
  const raw = sources[vendor]
  const input = stage === 'central' ? adapt(raw) : raw
  const products = pages.map((_, i) => {
    if ('name' in input) return input
    if (stage === 'scattered' || (stage === 'partial' && i === 0)) return adapt(input)
  })
  function reset() { set('old'); change(false) }
  const prompts = {
    old: '这只杯子卖 29.90 元。今天供货商换了一套接口。',
    broken: '名称改叫 title，价格变成 2990 分。两个页面都读不到旧字段了。',
    partial: '商品页好了。购物车、收藏夹、订单页也得跟着改吗？',
    scattered: '四个页面都能显示了。每个页面各写了一次转换。',
    central: '在入口转换一次，四个页面都拿到了熟悉的格式。',
  }
  return <Panel name="阿橘的小店" group={0}>
    <div className="dp-hero">
      <div className="dp-between"><strong><Store size={18}/>阿橘的小店</strong><small><i />{vendor}</small></div>
      <div className="dp-headline">换个接口，要改几个地方？</div>
      <div className="dp-pair">
        {[Package, ShoppingCart].map((Icon, i) => {
          const product = products[i]
          return <div className="dp-product" key={i} data-bad={!product}>
            <small><Icon size={15}/>{pages[i]}</small>
            <Mug mint={!!i} />
            <span>{product?.name ?? '名称缺失'}</span>
            <b>{product ? money(product.price) : '价格缺失'}</b>
          </div>
        })}
      </div>
      <div className="dp-note" role="status">{again ? stage === 'central'
        ? '新供应商用 amount 报价。只改入口，四个页面照旧读取 price。'
        : '新供应商用 amount 报价。四个页面都要把新字段转成 price。' : prompts[stage]}</div>
      <div className="dp-row">
        {stage === 'old' && <button className="dp-primary" onClick={() => set('broken')}>切换新接口</button>}
        {stage === 'broken' && <button className="dp-primary" onClick={() => set('partial')}>先修好商品页</button>}
        {stage === 'partial' && <>
          <button onClick={() => set('scattered')}>逐页修改</button>
          <button className="dp-primary" onClick={() => set('central')}>在入口统一转换</button>
        </>}
        {done && !again && <button className="dp-primary" onClick={() => change(true)}>再换一家供应商</button>}
        {stage !== 'old' && <button onClick={reset}>重来</button>}
      </div>
      {again && <div className="dp-impact" aria-live="polite">
        {(['scattered', 'central'] as const).map((kind, i) => <button key={kind} onClick={() => set(kind)} aria-pressed={stage === kind}>
          <small>{i ? '统一转换' : '逐页转换'}</small>
          <strong>修改 {i ? 1 : pages.length} 处</strong>
          <span>{i ? '数据入口' : pages.join(' · ')}</span>
        </button>)}
      </div>}
      <MapLink />
    </div>
  </Panel>
}

export function Adapter() {
  const [vendor, choose] = useState<typeof vendors[number]>('新接口')
  const [on, toggle] = useState(false)
  const raw = sources[vendor]
  const view = on ? adapt(raw) : 'name' in raw ? raw : undefined
  return <Panel name="商品接口转换" group={0}>
    <Pick label="数据来源" options={vendors} selected={vendor} onPick={choose} />
    <div className="dp-code">{Object.entries(raw).map(([field, value]) =>
      <div key={field}><b>{field}</b> {JSON.stringify(value)}</div>)}</div>
    <div className="dp-row">↓ <button aria-pressed={on} onClick={() => toggle(!on)}>{on ? '关闭适配器' : '开启适配器'}</button> ↓</div>
    <div className="dp-code" role="status">{view ? <>name {view.name}<br/>price {view.price}</> : '缺少 name 和 price'}</div>
    <Metrics items={pages.slice(0, 2).map(name => [name, view ? money(view.price) : '无法显示'])} />
    <details><summary>看看改了哪里</summary><Diff before={<>商品页、购物车各写一遍 <mark>priceInCents / 100</mark></>} after={<>入口只换算一次，页面仍然读 <mark>product.price</mark></>} /></details>
  </Panel>
}

const fresh = { price: 29.9, cache: undefined as number | undefined, reads: 0, hits: 0, hit: false, from: '', result: undefined as number | undefined }
export function Cache() {
  const [on, enable] = useState(true)
  const [state, update] = useState(fresh)
  const { reads, hits, cache, price, result, from, hit } = state
  function query(page: string) {
    const hit = on && cache !== undefined
    const value = hit ? cache : price
    update({ ...state, hit, result: value, from: page, cache: on ? value : undefined,
      reads: reads + Number(!hit), hits: hits + Number(hit) })
  }
  return <Panel name="商品查询缓存" group={0}>
    <div className="dp-between"><strong>阿橘马克杯 · {money(price)}</strong>
      <button aria-pressed={on} onClick={() => { enable(!on); update({ ...fresh, price }) }}>{on ? '关闭缓存' : '开启缓存'}</button></div>
    <div className="dp-row">{pages.slice(0, 3).map(page => <button key={page} onClick={() => query(page)}>{page}查杯子</button>)}</div>
    <div className="dp-flow dp-trace" data-running={!!from} data-hit={hit} key={reads + hits}>
      <b>{from || '页面'}</b><span>→</span>{on && <><b data-active={hit}>缓存</b><span data-muted={hit}>→</span></>}
      <b data-active={!!from && !hit} data-muted={hit}>商品库</b>
    </div>
    <Metrics items={[[ '查询请求', reads + hits ], ['实际读取', reads], ['缓存命中', hits]]} />
    <div className="dp-note" role="status">{result === undefined ? reads ? '缓存已清空。再查一次，看看现在的价格。' : '先在商品页查询，再去购物车查同一只杯子。' :
      from + ' · ' + money(result) + (result !== price ? '，结果还停在旧价格。' : hit ? '，直接复用缓存。' : '，读了商品库。')}</div>
    <div className="dp-row">
      <button disabled={price === 39.9} onClick={() => update({ ...state, price: 39.9 })}>商品改价为 ¥39.90</button>
      <button disabled={cache === undefined} onClick={() => update({ ...state, cache: undefined, hit: false, result: undefined, from: '' })}>清空缓存</button>
      <button onClick={() => { update(fresh); enable(true) }}>重置</button>
    </div>
  </Panel>
}
