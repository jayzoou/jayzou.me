import { useContext, useLayoutEffect, useRef, useState } from 'react'
import { Eye, Map as MapIcon, Minus, Plus, RotateCcw, ShoppingBag, Truck } from 'lucide-react'
import { lessonMode } from '../event-loop/lessonMode'
import { Can } from '../vue/Can'
import { Pick, Slider, Stages } from './Lab'
import { AtlasEntry } from './Atlas'
import { Painting } from './Paint'

const parts = ['商品', '小计', '提示', '结算'] as const
const views = ['页面', 'DOM', '样式', '布局', '绘制'] as const

export function Opening() {
  const [amount, count] = useState(2)
  const [reserve, keep] = useState(false)
  const [inspect, look] = useState(false)
  const [view, setView] = useState<typeof views[number]>('DOM')
  const [selected, pick] = useState<typeof parts[number]>('结算')
  const [mint, color] = useState(false)
  const [height, resize] = useState(44)
  const [receipt, pay] = useState(false)
  const [lift, measure] = useState(0)
  const [box, describe] = useState('')
  const [target, open] = useState<{ button: HTMLElement; stage?: string }>()
  const cart = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (inspect && frame.current && frame.current.getBoundingClientRect().top < 0) {
      frame.current.scrollIntoView({ block: 'start' })
    }
  }, [inspect])
  const base = useRef<HTMLDivElement>(null)
  const mode = useContext(lessonMode)
  const free = amount >= 3
  const gone = free && !reserve
  const lens = inspect ? view : '页面'
  const tree = lens === 'DOM'
  const layout = lens === '布局'
  const part = layout ? selected : '结算'
  useLayoutEffect(() => {
    const root = cart.current
    const baseline = base.current
    if (!root || !baseline || mode === 'read' || lens === '绘制') return
    const update = () => {
      const buttons = root.querySelectorAll<HTMLElement>('[data-part]')
      measure(baseline.offsetTop - buttons[3].offsetTop)
      const node = buttons[parts.indexOf(part)]
      const rect = node.getBoundingClientRect()
      const at = root.getBoundingClientRect()
      describe(rect.width === 0 ? '没有布局框' :
        `${Math.round(rect.width)} × ${Math.round(rect.height)} px · x ${Math.round(rect.left - at.left)} · y ${Math.round(rect.top - at.top)}`)
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(root)
    root.querySelectorAll('[data-part]').forEach(el => observer.observe(el))
    return () => observer.disconnect()
  }, [part, mode, lens, gone, height])
  function reset() {
    count(2); keep(false); look(false); setView('DOM'); color(false); resize(44); pick('结算'); pay(false)
  }
  function highlight(name: typeof parts[number]) {
    return (tree || layout) && selected === name
  }
  function selectArea(name: typeof parts[number]) {
    return tree && <button className="br-hit" aria-label={'选中' + name} onClick={() => pick(name)} />
  }
  return <section ref={frame} className="br-lab br-hero" aria-label="阿橘的购物车" data-knowledge-exclude="" hidden={mode === 'read'}>
    <div className="br-window"><i aria-hidden="true" /><span><ShoppingBag size={15}/> 阿橘的小店</span>
      <button aria-label="重置购物车" onClick={reset}><RotateCcw size={16} /></button>
    </div>
    <div className="br-inside">
      <div className="br-title">我只加了一罐汽水，按钮怎么跑了？</div>
      {inspect && <Pick label="透视方式" options={views} value={view} onPick={setView} />}
      {lens === '绘制' ? <Painting /> :
        <div className="br-cart" ref={cart} data-layout={layout}>
          <div className="br-product" data-part="商品" data-pick={highlight('商品')}>
            <Can /><span><b>阿橘汽水</b><small>¥12 / 罐</small></span>
            <div className="br-counter">
              <button disabled={tree || amount === 1} aria-label="减一罐" onClick={() => { count(amount - 1); pay(false) }}><Minus size={18} /></button>
              <b>{amount}</b>
              <button className="br-add" disabled={tree || amount === 9} aria-label="加一罐" onClick={() => { count(amount + 1); pay(false) }}><Plus size={20} /></button>
            </div>{selectArea('商品')}
          </div>
          <div className="br-subtotal" data-part="小计" data-pick={highlight('小计')}>
            小计 <strong>¥{amount * 12}.00</strong>{selectArea('小计')}
          </div>
          <div className="br-space" style={{ height: height + 36 }}>
            <div className="br-baseline" style={{ height }} ref={base} data-show={gone && !tree} aria-hidden="true">
              <span>原位 ↑ {lift}px</span>
            </div>
            <div className="br-notice" data-part="提示" data-pick={highlight('提示')}
              style={{ display: gone ? 'none' : 'flex', visibility: free ? 'hidden' : 'visible' }}>
              <Truck size={16} /> 还差 {Math.max(0, 3 - amount)} 罐，就能免运费{selectArea('提示')}
            </div>
            <button style={{ height }} className="br-buy" data-up={gone} data-part="结算" data-mint={mint} data-pick={highlight('结算')}
              onClick={() => tree ? pick('结算') : pay(!receipt)}>{receipt ? '已核对 · 返回购物车' : '去结算'}</button>
          </div>
        </div>}
      {lens === '页面' && <>
        <div className="br-status" role="status">{receipt ? `小计 ¥${amount * 12} · ${free ? '已免运费' : '未满三罐'}，这里只是演示。` :
          !free ? '点 ＋ 加到三罐，留意「去结算」的位置。' : gone ?
            <>提示连位置一起收起，按钮上移了 <b>{lift}px</b>。</> : '提示看不见了，位置还在。按钮回到了原处。'}</div>
        {free && <div className="br-toggle"><button className="br-action" onClick={() => { keep(!reserve); pay(false) }}>
          {reserve ? '连位置一起收起' : '让按钮留在原地'}</button><small>当前 · {reserve ? 'visibility: hidden' : 'display: none'}</small></div>}
        {!inspect && <Stages skip={reserve && free && amount === 3 ? 1 : 0} select={(stage, button) => open({ stage, button })} />}
      </>}
      {(tree || layout) && <>
        <div className="br-tree"><small>section · 购物车</small>
          <Pick label="购物车节点" options={parts} value={selected} onPick={pick} /></div>
        <div className="br-status" role="status">{tree ?
          <>{['div', 'div', 'div', 'button'][parts.indexOf(selected)]} · {selected}节点{selected === '提示' && free ? gone ? '仍在 DOM 里，已经不占位置。' : '仍在 DOM 里，保留占位。' : '与上方选区对应。'}</> :
          <>{selected} · {box}</>}</div>
      </>}
      {lens === '样式' && <>
        <Pick label="按钮颜色" options={['杏橙', '薄荷']} value={mint ? '薄荷' : '杏橙'} onPick={v => color(v === '薄荷')} />
        <Slider label="按钮高度" min={44} max={64} value={height} change={resize} />
        <small>结算按钮 · {mint ? '#90dec0' : '#ffc077'} · {box}</small>
      </>}
      <div className="br-links">
        <button onClick={() => look(!inspect)} aria-expanded={inspect}><Eye size={16} />{inspect ? '返回购物车' : '透视购物车'}</button>
        <button onClick={e => open({ button: e.currentTarget })}><MapIcon size={16}/>查看全景图 ↗</button>
      </div>
    </div>
    <AtlasEntry amount={amount} reserve={reserve} target={target} open={open} />
  </section>
}
