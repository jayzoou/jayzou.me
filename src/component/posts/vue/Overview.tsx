import { Fragment, useContext, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { articleHeadingsContext } from '../../articleHeadingsContext'
import { Lab, Quantity } from './Controls'
import { Can } from './Can'
import './lesson.css'

const points = {
  template: ['模板', 3, '在 .vue 文件里写下商品名和小计的位置。'],
  ast: ['语法树', 3, '解析模板，得到有父子关系的节点，插值和普通文字可以分开处理。'],
  transform: ['转换', 3, '找出依赖数据的表达式，给需要检查的文字做标记。'],
  code: ['render', 3, '生成渲染函数。构建时做完这一步，浏览器以后只要调用它。'],
  event: ['点击 ＋', 1, '事件处理函数只做一件事，把数量加一。'],
  state: ['数量', 1, '数量是源头。单价乘数量，随时可以重新算出小计。'],
  track: ['响应式', 2, '上次渲染读过数量。这次写入新值，Vue 就能找到要更新的组件。'],
  queue: ['排队', 5, '调度器把更新任务排入队列。同一轮重复提交同一个组件的更新，可以合并。'],
  render: ['渲染', 4, '调用上面生成的 render，用这一刻的数据算出界面描述。'],
  vnode: ['VNode', 4, '用普通对象描述标签、属性、文字和子节点。它还在内存里。'],
  patch: ['对比', 4, 'patch 对照新旧描述，决定哪些节点保留、移动、创建或移除。'],
  dom: ['页面', 4, '渲染器改动真实 DOM，接下来由浏览器把结果画到屏幕上。'],
  parent: ['购物车', 6, '父组件收好每件商品的数量，负责计算总价。'],
  child: ['商品行', 6, '子组件通过 props 收到数量，用 emit 把加一的意图送回父组件。'],
  server: ['服务端', 7, '服务端先根据初始状态把组件渲染成 HTML。'],
  html: ['HTML', 7, '浏览器先展示已有的内容。这时 Vue 的点击处理函数可能还没接上。'],
  hydrate: ['接管', 7, 'hydration 用相同的初始状态对齐已有 DOM，接好事件和后续更新。'],
} as const
type Point = keyof typeof points
type Selection = { point: Point; from?: Point }
const transfers: Partial<Record<Point, string>> = {
  ast: '传入模板字符串。解析器把标签、属性和插值整理成一棵树。',
  transform: '沿树访问每个节点，找出固定文字和需要在运行时求值的部分。',
  code: '根据处理过的节点生成代码，把动态文字的标记也写进函数。',
  state: '加号调用事件处理函数，写入新的数量。这里没有操作 DOM。',
  track: '写入时按属性查找上一次登记的依赖，通知用过数量的计算和组件。',
  queue: '交给调度器的是组件更新任务。三次通知，同一份任务只需排队一次。',
  render: '执行队列里的更新任务时，渲染函数才会读到最后一次写入的数量。',
  vnode: '函数返回新的虚拟节点，其中的小计文字已经用最新数量算好了。',
  patch: '把上次保存的 VNode 和刚生成的 VNode 一起交给渲染器。',
  dom: '这一次的差异是两处文字，渲染器对已有元素写入新内容。',
  child: '向下传 quantity，向上报 add。父组件处理 add 后，再传回新的 quantity。',
  html: '服务端将初始订单渲染成 HTML 字符串，随响应发给浏览器。',
  hydrate: '浏览器加载脚本，用同一份初始数据对齐已有节点并绑定点击事件。',
}
const start: Point[] = ['state', 'state', 'track', 'template', 'vnode', 'queue', 'child', 'hydrate', 'event']

function Atlas({ initial, count, dismiss }: { initial: Point; count: number; dismiss: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [{ point, from }, select] = useState<Selection>({ point: initial })
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])
  const [name, chapter, detail] = points[point]
  const order: Partial<Record<Point, string>> = {
    state: count + ' 罐', render: '12 × ' + count, dom: '¥' + 12 * count,
  }
  function close() {
    dialog.current?.close()
    dismiss()
  }

  function lane(ids: Point[]) {
    return <div className="vl-lane">{ids.map((id, i) => {
      const prev = ids[i - 1]
      return <Fragment key={id}>
        {i > 0 && <button className="vl-edge" aria-label={points[prev][0] + ' 到 ' + points[id][0]}
          aria-pressed={point === id && from === prev} onClick={() => select({ point: id, from: prev })}>{id === 'child' ? '⇄' : '→'}</button>}
        <button aria-pressed={point === id && !from} onClick={() => select({ point: id })}>
          {points[id][0]}{order[id] && <span className="vl-value">{order[id]}</span>}
        </button>
      </Fragment>
    })}</div>
  }
  return <dialog className="vue-lab vl-atlas" aria-label="Vue 全景图" ref={dialog} onCancel={e => { e.preventDefault(); close() }}
    onClick={e => { if (e.target === e.currentTarget) close() }}>
    <div className="vl-inner">
      <div className="vl-row"><b>Vue 的底层逻辑</b><button aria-label="关闭全景图" onClick={close}>×</button></div>
      <div className="vl-compile"><small>构建时 · 提前准备好一份函数</small>
        {lane(['template', 'ast', 'transform', 'code'])}
      </div>
      <small>运行时 · 开场这笔订单</small>
      {lane(['event', 'state', 'track', 'queue'])}
      <button className="vl-connect" aria-pressed={from === 'queue'} onClick={() => select({ from: 'queue', point: 'render' })}>
        ↓ 轮到组件更新，调用 render
      </button>
      {lane(['render', 'vnode', 'patch', 'dom'])}
      <small>拆成组件 · props 传值，emit 报告操作</small>
      {lane(['parent', 'child'])}
      <small>首次打开 · 如果服务端先生成页面</small>
      {lane(['server', 'html', 'hydrate'])}
      <div className="vl-note" aria-live="polite">
        <b>{from ? points[from][0] + ' → ' : ''}{name}</b> {from ? transfers[point] : detail}
        <a href={'#heading-' + chapter} onClick={() => {
          close()
          const target = document.getElementById('heading-' + chapter)
          if (target) { target.tabIndex = -1; target.focus({ preventScroll: true }) }
        }}>去第 {chapter} 章试试 →</a>
      </div>
    </div>
  </dialog>
}

function MapEntry({ open }: { open: (button: HTMLButtonElement) => void }) {
  const { headings, activeId } = useContext(articleHeadingsContext)
  const [menus, setMenus] = useState<{ side: Element; top: Element }>()
  useEffect(() => {
    if (!headings.length) return
    const side = document.querySelector('.content-with-toc > .toc')
    const top = document.querySelector('main .article-actions')
    if (side && top) setMenus({ side, top })
  }, [headings])
  if (!menus) return null
  const chapter = Number(activeId.slice(8)) || 1
  return <>
    {createPortal(<button className="vl-rail" onClick={e => open(e.currentTarget)}>
      <span>Vue 全景图 ↗</span>
      <span className="vl-trail">{['数据', '渲染', '页面'].map((label, i) =>
        <Fragment key={label}>{i > 0 && ' → '}<b data-on={[[1, 2, 6], [3, 5], [4, 7]][i].includes(chapter) || chapter === 8}>{label}</b></Fragment>)}</span>
      {chapter > 1 && <span>当前 · {points[start[chapter]][0]}</span>}
    </button>, menus.side)}
    {createPortal(<button className="article-action vl-mobile" onClick={e => open(e.currentTarget)}>全景图</button>, menus.top)}
  </>
}

export function Overview() {
  const { activeId } = useContext(articleHeadingsContext)
  const [origin, open] = useState<HTMLButtonElement | null>(null)
  const [selection, select] = useState(0)
  const [{ count, prior }, update] = useState({ count: 1, prior: 1 })
  function change(n: number) {
    update({ count: n, prior: count })
    select(n - count === 3 ? 7 : 6)
  }
  const explanations = [
    '点一下 ＋，看数量和小计怎么一起变。也可以点图里的方框和箭头。',
    '模板在构建时就翻译好了。加一罐时，浏览器只需再用一次这份函数。',
    '你的代码只改了数量。价格没动，小计可以用数量重新算出来。',
    '上次渲染读过数量，所以改了它，Vue 就知道该安排谁重新渲染。',
    '渲染函数用最新的数量算出一份描述，里面写着小计应该显示 ¥' + count * 12 + '。',
    'Vue 对照前后两份描述，更新数量和小计。商品名、单价和按钮都留在原地。',
    '这次只有数量和小计的文字需要改。商品名、单价和按钮都沿用原来的元素。',
    '同步写了三次数量，Vue 可以合成一次组件更新。第 5 章能看到实际更新次数。',
  ]
  const names = ['数量', '渲染函数', '页面']
  const values = [String(count), '12 × ' + count, '¥' + count * 12]
  return <Lab title="阿橘的小店" className="vl-hero">
    <MapEntry open={open} />
    {origin && <Atlas count={count} initial={start[Number(activeId.slice(8)) || 0]} dismiss={() => {
      open(null)
      origin.focus({ preventScroll: true })
    }} />}
    <div className="vl-question">你只改了数量，谁帮你改了小计？</div>
    <div className="vl-order">
      <div className="vl-drink"><Can /><div><b>阿橘汽水</b><small>¥12 / 罐</small></div></div>
      <Quantity value={count} change={change} />
      <div className="vl-sum"><small>小计</small><strong key={count} className={count !== prior ? 'vl-flash' : ''}>¥{count * 12}</strong></div>
    </div>
    <div className="vl-result" aria-live="polite">{prior === count ? '阿橘的小店 · 第一笔订单' :
      <>{prior} → {count} 罐 <b>¥{prior * 12} → ¥{count * 12}</b></>}</div>
    <button className="vl-build" aria-pressed={selection === 1} onClick={() => select(1)}>模板编译 <small>构建时已完成</small></button>
    <div className="vl-lane">
      {names.map((label, i) => <Fragment key={label}>
        {i > 0 && <button className="vl-edge" aria-label={names[i - 1] + ' 到 ' + label} aria-pressed={selection === i * 2 + 1}
          onClick={() => select(i * 2 + 1)}>→</button>}
        <button aria-pressed={selection === i * 2 + 2} onClick={() => select(i * 2 + 2)}>
          <span key={count} className={prior !== count ? 'vl-pulse' : ''}>{label}<small>{values[i]}</small></span>
        </button>
      </Fragment>)}
    </div>
    <div className="vl-explain" aria-live="polite">{explanations[selection]}</div>
    <div className="vl-row">
      <button className="vl-link" disabled={count > 96} onClick={() => change(count + 3)}>一次连加 3 罐</button>
      <button className="vl-link" onClick={e => open(e.currentTarget)}>查看全景图 ↗</button>
    </div>
  </Lab>
}
