import { useState } from 'react'
import { Bell, BellOff, Check } from 'lucide-react'
import { Diff, Flow, Metrics, Panel, Pick } from './Bench'

const stations = ['后厨', '库存', '顾客通知', '销售统计', '打印小票']
const initial = stations.slice(0, 4)
type Notice = { number: number; recipients: string[] }
// The order creator only knows the channel when the broker is enabled.
function createPublisher(subscribers: Set<string>, channel: boolean) {
  type Listener = (notice: Notice) => void
  const direct = new Set<Listener>()
  const topics = new Map<string, Set<Listener>>()
  function subscribe(topic: string, callback: Listener) {
    const listeners = topics.get(topic) ?? new Set<Listener>()
    listeners.add(callback)
    topics.set(topic, listeners)
  }
  function publish(topic: string, notice: Notice) {
    topics.get(topic)?.forEach(receive => receive(notice))
  }
  for (const station of subscribers) {
    const receive = (notice: Notice) => notice.recipients.push(station)
    if (channel) subscribe('created', receive)
    else direct.add(receive)
  }
  return (number: number) => {
    const notice: Notice = { number, recipients: [] }
    if (channel) publish('created', notice)
    else direct.forEach(receive => receive(notice))
    return notice
  }
}

export function Subscriptions() {
  const [enabled, set] = useState(() => new Set(initial))
  const [printer, add] = useState(false)
  const [channel, mode] = useState(true)
  const [history, save] = useState<Notice[]>([])
  const submit = createPublisher(enabled, channel)
  const last = history.at(-1)
  const next = (last?.number ?? 0) + 1
  function toggle(name: string) {
    const copy = new Set(enabled)
    if (copy.has(name)) copy.delete(name)
    else copy.add(name)
    set(copy)
  }
  return <Panel name="订单通知" group={3}>
    <Pick label="通知方式" options={['观察者', '发布订阅'] as const} selected={channel ? '发布订阅' : '观察者'} onPick={s => mode(s === '发布订阅')} />
    <Flow nodes={channel ? ['下单', '消息中心', '订阅者'] : ['下单', '观察者']} active={1} />
    <small>{channel ? '接收方在消息中心订阅「订单已创建」。' : '订单系统直接保存接收方的回调。'} 点击切换订阅。</small>
    <div className="dp-recipients">
      {(printer ? stations : initial).map(name => {
        const subscribed = enabled.has(name)
        const Icon = subscribed ? Bell : BellOff
        return <button key={name} data-notified={last?.recipients.includes(name)} aria-pressed={subscribed} onClick={() => toggle(name)}>
          <Icon size={16} />{name}{last?.recipients.includes(name) && <Check key={last.number} aria-label="收到上一单" size={14} />}<small>{subscribed ? '已订阅' : '已取消'}</small>
        </button>
      })}
    </div>
    <div className="dp-row">
      <button className="dp-primary" onClick={() => save([...history.slice(-2), submit(next)])}>提交订单 #{next}</button>
      {!printer && <button onClick={() => { add(true); toggle('打印小票') }}>＋ 增加打印小票</button>}
      <button onClick={() => { save([]); set(new Set(initial)); add(false) }}>重置</button>
    </div>
    <div className="dp-code" role="status">
      {last ? history.map(({ number, recipients }) => <div key={number} data-active={number === last.number}>
        #{number} → {recipients.join('、') || '无人接收'}</div>) : '取消销售统计，看看下一单发给谁。'}
    </div>
  </Panel>
}

const orders = ['A', 'B', 'C', 'D']
function readOrders(size: number, count: number) {
  const pages: string[][] = []
  for (let i = 0; i < orders.length; i += size) pages.push(orders.slice(i, i + size))
  let reads = 0
  function* items() {
    for (const page of pages) {
      reads++
      yield* page
    }
  }
  const it = items()
  const exported: string[] = []
  let done = false
  for (let i = 0; i < count; i++) {
    const result = it.next()
    if (result.done) done = true
    else exported.push(result.value)
  }
  return { pages, reads, done, exported }
}

export function Iterator() {
  const [size, resize] = useState(2)
  const [paged, switchTo] = useState(true)
  const [count, take] = useState(0)
  const { pages, reads, done, exported } = readOrders(paged ? size : orders.length, count)
  const current = !done && exported.at(-1)
  return <Panel name="逐条导出订单" group={3}>
    <Pick label="数据来源" options={['完整数组', '分页数据'] as const} selected={paged ? '分页数据' : '完整数组'} onPick={s => switchTo(s === '分页数据')}/>
    {paged && <Pick label="每页条数" options={['1 条', '2 条', '4 条']} selected={size + ' 条'} onPick={s => resize(Number(s[0]))}/>}
    <div className="dp-pages">
      {pages.map((page, i) => <div key={i} data-muted={i >= reads && paged}>
        <small>{paged ? '第 ' + (i + 1) + ' 页' : '全部订单'}</small>
        <div>{page.map(id => <b key={id} data-active={current === id}>{id}{exported.includes(id) && <Check size={12} />}</b>)}</div>
      </div>)}
    </div>
    <div className="dp-row">
      <button className="dp-primary" disabled={done} onClick={() => take(count + 1)}>取下一条 →</button>
      <button onClick={() => take(0)}>重新导出</button>
    </div>
    <div role="status">
      <Metrics items={[[ '当前订单', current || '—' ], [paged ? '已读取页数' : '数组长度', paged ? reads : orders.length], ['done', String(done)]]}/>
      {done ? '已导出完毕' : '已导出'} {exported.join(' → ') || '暂无'}
    </div>
    <details><summary>谁来记住页码？</summary>
      <Diff before="打印和导出都要判断这一页有没有读完。" after={<>换页交给迭代器，导出只管 <mark>next()</mark>。</>} />
    </details>
  </Panel>
}
