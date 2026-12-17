import { useState } from 'react'
import { ArrowDown, ArrowUp, CheckCircle2, CircleDashed, X } from 'lucide-react'
import { Flow, Metrics, Panel, Pick, Replay } from './Bench'
import { adapt, money, sources, type Product } from './products'

const layers = ['转换数据', '缓存结果', '记录日志'] as const
type Layer = typeof layers[number]
type Lookup = (id: string) => Product
const labels = { 转换数据: '适配器', 缓存结果: '缓存代理', 记录日志: '日志装饰器' }

// Wrap the same reader from the inside out. Both calls share this run's cache.
function run(layers: readonly Layer[]) {
  const nodes = ['页面', ...layers.map(l => ({ 转换数据: '转换', 缓存结果: '缓存', 记录日志: '日志' })[l]), '商品库']
  const frames: { nodes: string[]; active: number; note: string }[] = []
  const log: string[] = []
  let reads = 0
  let hits = 0
  let turn = 0
  function trace(active: number, text: string) {
    frames.push({ nodes, active, note: '第 ' + turn + ' 次 · ' + text })
  }
  const source: Lookup = () => {
    reads++
    trace(nodes.length - 1, '读取商品库，拿到 2990 分。')
    return sources.新接口
  }
  const read = layers.reduceRight<Lookup>((inner, layer, i) => {
    const at = i + 1
    if (layer === '转换数据') return id => {
      trace(at, '向内查询，等待原始数据。')
      const item = adapt(inner(id))
      trace(at, '转换字段和价格单位，得到 29.90 元。')
      return item
    }
    if (layer === '记录日志') return id => {
      log.push(id)
      trace(at, '在调用前记录一条查询日志。')
      return inner(id)
    }
    const cache = new Map<string, Product>()
    return id => {
      const existing = cache.get(id)
      if (existing) {
        hits++
        trace(at, '命中缓存，直接返回，里面的步骤全部跳过。')
        return existing
      }
      trace(at, '没有缓存，继续向内查。')
      const product = inner(id)
      cache.set(id, product)
      trace(at, '保存查询结果，供下次使用。')
      return product
    }
  }, source)
  function query() {
    turn++
    trace(0, '页面查询马克杯。')
    const data = read('cup')
    trace(0, 'price' in data ? '页面显示 ' + money(data.price) + '。' : '页面缺少 name 和 price。')
    return data
  }
  const results = [query(), query()]
  const name = results.every(item => 'name' in item && item.name === '阿橘马克杯')
  const price = results.every(item => 'price' in item && item.price === 29.9)
  return { frames, nodes, reads, hits, logs: log.length, name, price }
}

function Counts({ result }: { result: ReturnType<typeof run> }) {
  return <Metrics items={[[ '实际读取', result.reads + ' 次' ], ['缓存命中', result.hits + ' 次'], ['日志', result.logs + ' 条']]} />
}

export function Pair() {
  const [adapted, translate] = useState(true)
  const [cached, toggle] = useState(true)
  const layers: Layer[] = []
  if (cached) layers.push('缓存结果')
  if (adapted) layers.push('转换数据')
  const result = run(layers)
  return <Panel name="转换与缓存" group={0}>
    <strong>两次查询，一起试</strong>
    <Flow nodes={result.nodes} />
    <div className="dp-row">
      <button aria-pressed={cached} onClick={() => toggle(!cached)}>缓存代理 {cached ? '开' : '关'}</button>
      <button aria-pressed={adapted} onClick={() => translate(!adapted)}>适配器 {adapted ? '开' : '关'}</button>
    </div>
    <div className="dp-note" role="status">{result.price ? '两次都显示 ¥29.90' : '两次都缺少价格字段'}，实际读取 {result.reads} 次。</div>
  </Panel>
}

const methods = ['原始函数', '适配器', '装饰器', '代理'] as const
type Method = typeof methods[number]
const single: Record<Method, Layer[]> = { 原始函数: [], 适配器: ['转换数据'], 装饰器: ['记录日志'], 代理: ['缓存结果'] }
export function Compare() {
  const [method, select] = useState<Method>('原始函数')
  const [started, start] = useState(false)
  const [combo, combine] = useState(false)
  const [outside, swap] = useState(true)
  const layers: Layer[] = combo ? outside ? ['记录日志', '缓存结果', '转换数据'] : ['缓存结果', '记录日志', '转换数据'] : single[method]
  const result = run(layers)
  return <Panel name="同一个查询函数" group={0}>
    <Pick label="包装方式" options={methods} selected={combo ? undefined : method} onPick={m => { select(m); combine(false); start(true) }} />
    <Flow nodes={result.nodes} active={combo ? 1 : -1} />
    {started && <div role="status">
      <Counts result={result} />
      <div className="dp-note">{result.price ? '页面收到 name 和 price，显示 ¥29.90。' : '返回原始字段 title 和 priceInCents。'}
        {combo && (outside ? '日志在外，两次请求都先记一笔。' : '缓存先返回，第二次没有走到日志。')}</div>
    </div>}
    <div className="dp-row">
      {!started ? <button className="dp-primary" onClick={() => start(true)}>连续查询两次</button> :
        !combo ? <button className="dp-primary" onClick={() => { combine(true); swap(true) }}>把三层组合起来</button> :
          <button className="dp-primary" onClick={() => swap(!outside)}>交换日志和缓存</button>}
      {started && <button onClick={() => { select('原始函数'); start(false); combine(false) }}>重置</button>}
    </div>
    <small>每次切换都从空缓存开始，查询同一只杯子两次。</small>
  </Panel>
}

export function Workshop() {
  const [order, build] = useState<Layer[]>([])
  const result = run(order)
  const checks: [boolean, string][] = [
    [result.name, '两次都读到阿橘马克杯'],
    [result.price, '两次价格都是 ¥29.90'],
    [result.reads === 1, '商品库只读一次'],
    [result.logs === 2, '查询日志共两条'],
  ]
  const success = checks.every(([passed]) => passed)
  function move(i: number, delta: number) {
    const copy = [...order]
    copy.splice(i, 1)
    copy.splice(i + delta, 0, order[i])
    build(copy)
  }
  return <Panel name="组装查询流程" group={0}>
    <div className="dp-between"><strong>订单 #018 · 查询两次</strong><button onClick={() => build([])}>从头开始</button></div>
    <div className="dp-row">{layers.map(name => <button key={name} aria-pressed={order.includes(name)}
      onClick={() => build(order.includes(name) ? order.filter(x => x !== name) : [...order, name])}>{order.includes(name) ? '✓ ' : '＋'}{name}</button>)}</div>
    <div className="dp-stack">
      <small>商品页面 ↓</small>
      {!order.length && <div>选择上方能力，依次放进查询路径</div>}
      {order.map((name, i) => <div key={name}>
        <b>{labels[name]}</b>
        <button aria-label={'上移' + name} disabled={!i} onClick={() => move(i, -1)}><ArrowUp size={16}/></button>
        <button aria-label={'下移' + name} disabled={i === order.length - 1} onClick={() => move(i, 1)}><ArrowDown size={16}/></button>
        <button aria-label={'移除' + name} onClick={() => build(order.filter(x => x !== name))}><X size={16}/></button>
      </div>)}
      <small>↓ 外部商品库</small>
    </div>
    <Counts result={result} />
    <div role="status">
      <div className="dp-checks">{checks.map(([passed, text]) => {
        const Icon = passed ? CheckCircle2 : CircleDashed
        return <span key={text} data-pass={passed}><Icon size={16} aria-label={passed ? '通过' : '待解决'}/>{text}</span>
      })}</div>
      <div className="dp-note">{success ? '全部需求已满足！两次都记日志，第二次不用读库。' :
        result.logs === 1 ? '日志只记了一次。缓存提前返回时，哪一层被跳过了？' :
        !result.price ? '供货商传来的是分，页面需要的是元。' :
        result.reads > 1 ? '两次请求相同，谁能记住上一次的结果？' : '谁能在每次查询时都记上一笔？'}</div>
    </div>
    <Replay frames={result.frames} key={order.join()} label="回放查询" />
  </Panel>
}
