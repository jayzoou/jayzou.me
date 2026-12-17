import { useState, type ReactNode } from 'react'
import { Lab, Pick } from './Kit'
import { Source } from './Lesson'

const first = [{ id: 'A01', version: 1 }, { id: 'A02', version: 1 }]
const second = [{ id: 'A02', version: 2 }, { id: 'A03', version: 1 }]
const methods = ['直接拼接', 'Set 去重', 'Map 更新'] as const
const state = (version: number) => version === 2 ? '已发货' : '待发货'

export default function DeliveryPages({ children }: { children: ReactNode }) {
  const [method, choose] = useState<typeof methods[number]>(methods[0])
  const [loads, load] = useState(0)
  const [late, reverse] = useState(false)
  const [check, enforce] = useState(false)
  const pages = Array.from({length: loads}, () => second).flat()
  const orders = late ? [...pages, ...first] : [...first, ...pages]
  const seen = new Set<string>()
  const unique = orders.filter(({id}) => {
    if (seen.has(id)) return false
    seen.add(id)
    return true
  })
  const map = new Map<string, typeof orders[number]>()
  for (const order of orders) {
    const old = map.get(order.id)
    if (!check || !old || old.version < order.version) map.set(order.id, order)
  }
  const alternatives = [orders, unique, [...map.values()]]
  const kind = methods.indexOf(method)
  const rows = alternatives[kind]
  const repeated = rows.filter(row => row.id === 'A02')
  const changed = repeated[0].version === 2
  const summary = !loads ? '第二页也有 A02，状态变成了「已发货」。'
    : !kind ? '同一笔 A02 出现了 ' + repeated.length + ' 次。试试按编号去重。'
      : kind === 1 ? '只认第一次见到的编号。' + (changed ? '这次新记录先到。' : '第二页的更新被跳过了。')
        : check ? '只用更高的版本更新，A02 保留 v2。'
          : late ? '旧请求最后到，v1 覆盖了 v2。试试比较版本。' : loads>1 ? '重试后仍是三条，A02 的位置和状态都没变。'
            : 'A02 在原位更新了。重试第二页，行数还会变吗？'
  return <>
    <Lab title="分页订单列表">
      <Pick label="合并方式" options={methods} value={method} change={value => {
        choose(value)
        if (!loads && value !== methods[0]) load(1)
      }}/>
      <div className="ax-feed">
        <span>{late ? '第 2 页'+(loads>1 ? ' × '+loads : '') : '第 1 页'}<b>{late ? 'A02 · v2　A03' : 'A01　A02 · v1'}</b></span>
        <span aria-hidden>→</span>
        <span data-idle={!loads}>{late ? '第 1 页' : '第 2 页'}{!loads ? ' · 待加载' : loads > 1 && !late ? ' × '+loads : ''}<b>{late ? 'A01　A02 · v1' : 'A02 · v2　A03'}</b></span>
      </div>
      <div className="al-actions">
        <button className="al-primary" onClick={() => load(loads+1)} disabled={loads >= 2}>{loads ? '重试第 2 页' : '加载第 2 页'}</button>
        <button onClick={() => {load(0); choose(methods[0]); reverse(false); enforce(false)}}>重置</button>
      </div>
      <div className="ax-orders">
        <div>合并结果<span>{rows.length} 条</span></div>
        <ol key={kind+'-'+loads+'-'+late+'-'+check}>{rows.map(({id,version},i) =>
          <li key={i} data-focus={id === 'A02'}><b>{id}</b> <small>v{version}</small> <span>{state(version)}</span></li>)}</ol>
      </div>
      <div className="ax-status" role="status">{summary}</div>
      {loads > 0 && <>
        <div className="al-versus">
          {alternatives.slice(1).map((list,i) => <div key={i} role="group" aria-label={i ? 'Map 更新同编号记录' : 'Set 保留先到记录'}>
            {methods[i+1]} · {list.length} 条<b>A02 · {state(list.find(row => row.id==='A02')!.version)}</b>
          </div>)}
        </div>
        <div className="ax-checks">
          <label><input type="checkbox" checked={late} onChange={() => reverse(!late)}/>让旧请求晚到</label>
          <label><input type="checkbox" checked={check} onChange={() => {enforce(!check); choose('Map 更新')}}/>Map 比版本</label>
        </div>
      </>}
    </Lab>
    <Source line={kind === 0 ? 1 : kind === 1 ? 5 : check ? 13 : 14}>{children}</Source>
  </>
}
