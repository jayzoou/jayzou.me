import { useContext, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Boxes, Bell, Calculator, Map as MapIcon, PackageOpen, Store, X } from 'lucide-react'
import { chapterAt, designChapters } from '../../../../shared/ai/chapters'
import { articleHeadingsContext } from '../../articleHeadingsContext'
import { lessonMode } from '../event-loop/lessonMode'
import { Flow } from './Bench'

const areas = [
  { title: '商品中心', icon: PackageOpen, relation: '适配器换格式，代理决定是否真的去查。两者可以串起来。' },
  { title: '收银台', icon: Calculator, relation: '一次配送选一条规则，一杯奶茶却可以叠加好几种小料。' },
  { title: '页面交互', icon: Boxes, relation: '谁来创建和创建几个可以分开决定。工厂也可以返回同一份实例。' },
  { title: '订单中心', icon: Bell, relation: '订单来了通知我，或者等我要用时再取下一条。一个推，一个拉。' },
]
const notes = [
  ['换接口', 'Adapter', '供货商用分报价，购物车仍要显示元。', '供应商 → 转格式 → 购物车', '数据格式', '页面读取的字段', 1],
  ['少查询', 'Proxy', '刚查过这只杯子，购物车还要再查一次吗？', '页面 → 查缓存 → 商品库', '访问方式', '查询接口', 3],
  ['选配送', 'Strategy', '普通、加急、自提，这一单按哪条规则计算？', '结账 → 选规则 → 运费', '配送算法', '结账流程', 3],
  ['加小料', 'Decorator', '两份珍珠，一份椰果，怎么一层层加？', '原味 → 加珍珠 → 加椰果', '附加能力', '算价接口', 1],
  ['建提示', 'Factory', '把所有失败提示都加上关闭按钮。', '操作结果 → 工厂 → 提示', '创建细节', '页面传入的信息', 5],
  ['共用弹窗', 'Singleton', '登录、收藏、下单，能不能共用一个登录框？', '多个入口 → 取实例 → 登录框', '打开入口', '页面内的实例', 4],
  ['发通知', 'Pub/Sub', '新订单来了，哪些人要知道？', '下单 → 消息中心 → 订阅者', '订阅名单', '下单逻辑', 7],
  ['逐条取', 'Iterator', '订单分了页，谁来找下一条？', '导出 → 下一条 → 订单', '数据存放方式', '读取动作', 6],
] as const

function Atlas({ initial, dismiss }: { initial: number; dismiss: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [index, select] = useState(initial)
  const [mode, by] = useState('按需求看')
  const [comparing, compare] = useState(false)
  const [short, english, question, path, change, fixed, other] = notes[index]
  const chapter = designChapters[index]
  const group = Math.floor(index / 2)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  function close() { ref.current?.close(); dismiss() }
  return <dialog className="dp-panel dp-atlas" data-area={group} ref={ref} aria-label="设计模式全景图"
    onCancel={event => { event.preventDefault(); close() }} onClick={event => { if (event.currentTarget === event.target) close() }}>
    <div className="dp-sheet">
      <div className="dp-between"><strong><Store size={19} /> 阿橘的小店</strong>
        <button aria-label="关闭全景图" onClick={close}><X size={17} /></button></div>
      <div className="dp-row">{['按需求看', '按模式看'].map(label =>
        <button key={label} aria-pressed={mode === label} onClick={() => by(label)}>{label}</button>)}</div>
      <div className="dp-quadrants">
        {areas.map(({ title, icon: Icon }, area) => <div key={title} data-area={area} data-selected={area === group}>
          <strong><Icon size={16} />{title}</strong>
          <div>{[2 * area, 2 * area + 1].map(i => <button key={i} aria-pressed={index === i}
            onClick={() => { select(i); compare(false) }}>{mode === '按需求看' ? notes[i][0] : designChapters[i].title.replace('模式', '')}</button>)}</div>
        </div>)}
      </div>
      <div className="dp-focus" aria-live="polite">
        <div className="dp-between"><strong>{chapter.title} · {english}</strong><small>{short}</small></div>
        <p>{question}</p>
        <Flow nodes={path.split(' → ')} active={1} />
        {comparing ? <p>{index === 1 || index === 3 ? '装饰器给调用加日志，缓存代理能直接返回旧结果。把两者换个顺序，日志条数也会变。' : areas[group].relation}</p> :
          <p>会变的是{change}，{fixed}保持不变。</p>}
      </div>
      <div className="dp-between">
        <button aria-pressed={comparing} onClick={() => compare(!comparing)}>{comparing ? '看职责' : '对比' + designChapters[other].title.replace('模式', '')}</button>
        <a href={'#heading-' + chapter.id} onClick={() => {
          close()
          const target = document.getElementById('heading-' + chapter.id)
          if (target) { target.tabIndex = -1; target.focus({ preventScroll: true }) }
        }}>动手试试 →</a>
      </div>
    </div>
  </dialog>
}

export function MapLink() {
  const { activeId, headings } = useContext(articleHeadingsContext)
  const [menus, setMenus] = useState<{ side: Element; top: Element }>()
  const [origin, show] = useState<HTMLElement>()
  const mode = useContext(lessonMode)
  const active = chapterAt(activeId, designChapters)
  const index = active ? designChapters.indexOf(active) : ['heading-5', 'heading-6'].includes(activeId) ? 1 : 0
  useEffect(() => {
    if (!headings.length) return
    const side = document.querySelector('.content-with-toc > .toc')
    const top = document.querySelector('main .article-actions')
    if (side && top) setMenus({ side, top })
  }, [headings])
  if (mode === 'read') return null
  return <>
    <button className="dp-link" onClick={e => show(e.currentTarget)}><MapIcon size={16} />查看全景图 ↗</button>
    {menus && createPortal(<button className="dp-rail" onClick={e => show(e.currentTarget)}>
      <b>模式全景图 ↗</b>
      {areas.map(({ title, icon: Icon }, i) => <span key={title} data-area={i} data-selected={!!active && i === Math.floor(index / 2)}><Icon size={14} />{title}</span>)}
    </button>, menus.side)}
    {menus && createPortal(<button className="article-action dp-mobile" onClick={e => show(e.currentTarget)}>全景图</button>, menus.top)}
    {origin && <Atlas initial={index} dismiss={() => { show(undefined); origin.focus({ preventScroll: true }) }} />}
  </>
}
