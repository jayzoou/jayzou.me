import { useState } from 'react'
import { Check, CircleAlert, X } from 'lucide-react'
import { Diff, Flow, Metrics, Panel, Pick } from './Bench'

const places = ['加入购物车', '提交订单', '付款'] as const
const icons = ['圆形叹号', '叉号'] as const
const colors = ['珊瑚红', '琥珀黄'] as const
type Style = { color: typeof colors[number]; icon: typeof icons[number]; close: boolean }
const defaults: Style = { color: colors[0], icon: icons[0], close: false }
function createToast(action: string, failed: boolean, style: Style) {
  return failed ? { ...style, text: action + '失败' } : { color: '薄荷绿', icon: '勾号', close: false, text: action + '成功' }
}

export function Factory() {
  const [shared, setShared] = useState(false)
  const [style, configure] = useState<Style>({ ...defaults, close: true })
  const [failed, fail] = useState(true)
  const [closed, hide] = useState<string[]>([])
  function change(next: Partial<Style>) { configure({ ...style, ...next }); hide([]) }
  return <Panel name="提示对象工厂" group={2}>
    <Pick label="提示创建方式" options={['各自创建', '统一创建'] as const} selected={shared ? '统一创建' : '各自创建'}
      onPick={choice => { setShared(choice === '统一创建'); hide([]) }} />
    <Flow nodes={['三个入口', shared ? '同一工厂' : '各写一份', '三条提示']} active={1} />
    <div className="dp-row">
      <button onClick={() => { fail(!failed); hide([]) }}>{failed ? '模拟成功' : '模拟失败'}</button>
      <button onClick={() => hide([])}>重新显示</button>
    </div>
    <div className="dp-toasts" aria-live="polite">
      {places.map((place, i) => {
        const toast = createToast(place, failed, shared || i === 0 ? style : defaults)
        const Icon = toast.icon === '勾号' ? Check : toast.icon === '叉号' ? X : CircleAlert
        return closed.includes(place) ? <div key={place}>{place} · 已关闭</div> :
          <div key={place} data-color={toast.color}>
            <Icon aria-label={toast.icon} size={18}/>{toast.text}
            {toast.close && <button aria-label={'关闭' + place + '提示'} onClick={() => hide([...closed, place])}><X size={17}/></button>}
          </div>
      })}
    </div>
    {failed && <>
      <small>{shared ? '正在修改工厂里的失败提示' : '正在修改购物车里的失败提示'}</small>
      <div className="dp-row">
        <button aria-pressed={style.close} onClick={() => change({ close: !style.close })}>带关闭按钮</button>
        <button onClick={() => change({ color: style.color === colors[0] ? colors[1] : colors[0] })}>换颜色</button>
        <button onClick={() => change({ icon: style.icon === icons[0] ? icons[1] : icons[0] })}>换图标</button>
      </div>
    </>}
    <details><summary>为什么关闭一条，另外两条还在？</summary>
      <Diff before="三个页面分别维护创建细节，改一处容易漏掉其他页面。" after={<>共享的是 <mark>createToast</mark>，每次调用都会创建一个独立对象。</>} />
    </details>
  </Panel>
}

type DialogState = { count: number; current?: number; visible: boolean; entries: number[]; source: string }
const empty: DialogState = { count: 0, visible: false, entries: [], source: '' }
export function Singleton() {
  const [shared, share] = useState(false)
  const [destroy, dispose] = useState(false)
  const [state, set] = useState(empty)
  function open(source: string) {
    const current = shared && state.current ? state.current : state.count + 1
    set({ current, count: current, visible: true, source, entries: [...state.entries.slice(-5), current] })
  }
  return <Panel name="登录框实例" group={2}>
    <Pick label="实例策略" options={['每次新建', '共用登录框'] as const} selected={shared ? '共用登录框' : '每次新建'}
      onPick={choice => { share(choice === '共用登录框'); set(empty) }}/>
    <div className="dp-row">{['登录', '收藏商品', '提交订单'].map(place =>
      <button key={place} onClick={() => open(place)}>{place}</button>)}</div>
    <div className="dp-dialog">
      {state.visible ? <><strong>{state.source} → 登录框 #{state.current}</strong>
        <button onClick={() => set({ ...state, current: destroy ? undefined : state.current, visible: false })}>关闭登录框</button></> :
        <small>{!state.count ? '点任意入口，看看打开的是几号。' : state.current ? '已隐藏。再从其他入口打开看看。' : '实例已销毁。'}</small>}
    </div>
    <div role="status">
      <Metrics items={[[ '累计创建', state.count + ' 个' ], ['当前可见', Number(state.visible) + ' 个']]} />
      最近打开 {state.entries.map(n => '#' + n).join(' → ') || '—'}
    </div>
    <Pick label="关闭行为" options={['关闭时隐藏', '关闭时销毁'] as const} selected={destroy ? '关闭时销毁' : '关闭时隐藏'}
      onPick={choice => { dispose(choice === '关闭时销毁'); set(empty) }}/>
    <small>改变设置会重新计数。{destroy ? '销毁后再开，会拿到新的实例。' : '隐藏时保留实例，试试共用。'}</small>
  </Panel>
}
