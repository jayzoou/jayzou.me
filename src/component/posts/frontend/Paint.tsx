import { useRef, useState, type CSSProperties } from 'react'
import { Can } from '../vue/Can'
import { changes } from './pipeline'
import { Lab, Slider, Stages } from './Lab'

const pieces = ['背景', '边框', '商品图', '文字', '按钮', '阴影']
export function Painting() {
  const [split, separate] = useState(false)
  const [off, hide] = useState<string[]>([])
  const [left, move] = useState(68)
  const track = useRef<HTMLDivElement>(null)
  const on = (name: string) => !off.includes(name)
  return <>
    <div className="br-layers" data-open={split}>
      <div className="br-stack">
        <div className="br-sheet" data-fill={on('背景')} data-edge={on('边框')} data-shadow={on('阴影')} />
        <div className="br-sheet">{on('商品图') && <Can />}</div>
        <div className="br-sheet">
          {on('文字') && <b>阿橘汽水 · ¥12</b>}
          {on('按钮') && <span>加入购物车</span>}
        </div>
        <div className="br-sheet" ref={track}>
          <button className="br-sticker" aria-label="拖动特价标签" style={{ left: left + '%' }}
            onClick={e => { if (e.detail === 0) move(left > 50 ? 20 : 70) }}
            onKeyDown={e => {
              if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
                e.preventDefault()
                move(Math.min(85, Math.max(15, left + (e.key === 'ArrowLeft' ? -5 : 5))))
              }
            }}
            onPointerDown={e => e.currentTarget.setPointerCapture(e.pointerId)}
            onPointerMove={e => {
              const bounds = track.current?.getBoundingClientRect()
              if (bounds && e.currentTarget.hasPointerCapture(e.pointerId)) {
                move(Math.round(Math.max(15, Math.min(85, 100 * (e.clientX - bounds.left) / bounds.width))))
              }
            }}>特价</button>
        </div>
      </div>
    </div>
    <div className="br-row">
      <button className="br-action" aria-pressed={split} onClick={() => separate(!split)}>{split ? '合在一起' : '拆开图层'}</button>
      <button onClick={() => { separate(false); hide([]); move(68) }}>重置</button>
    </div>
    <div className="br-row" role="group" aria-label="绘制内容">{pieces.map(item =>
      <button aria-pressed={on(item)} key={item} onClick={() => hide(on(item) ? [...off, item] : off.filter(n => n !== item))}>{item}</button>)}</div>
    <Slider label="特价标签" min={15} max={85} value={left} unit="%" change={move} />
    <small>左右拖动「特价」，或者点选上面的内容。这里按画面拆分，实际图层由浏览器决定。</small>
  </>
}

export function Cost() {
  const [query, filter] = useState('')
  const [selected, choose] = useState<typeof changes[number]>()
  const matches = changes.filter(c => (c.property + c.label).toLowerCase().includes(query.trim().toLowerCase()))
  const [before, compare] = useState(false)
  const item = before ? undefined : selected
  const style: CSSProperties = item && item.property !== 'textContent' ? {
    [item.property.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())]: item.value,
  } : {}
  return <Lab title="改一行，看哪里变了" kind="实际页面 · 路径示意">
    <div className="br-sample">
      <div style={style}>{item?.property === 'textContent' ? item.value : '阿橘汽水'}</div>
      <span>加入购物车</span>
    </div>
    <div className="br-head"><b>{item ? item.property + ' → ' + item.value : '初始样式'}</b>
      <button disabled={!selected} onClick={() => compare(!before)}>{before ? '看修改后' : '看原样'}</button></div>
    <Stages skip={item?.skip} />
    <div className="br-status" role="status">{item?.note ?? '第一次打开，先排好位置，再画出内容。'}</div>
    <div className="br-row">{changes.slice(0, 6).map(c => <button key={c.label} aria-pressed={c === item}
      onClick={() => { choose(c); compare(false) }}>{c.label}</button>)}</div>
    <label className="br-search">属性速查<input type="search" aria-label="查找 CSS 属性" placeholder="试试 padding、阴影…" value={query}
      onChange={e => filter(e.target.value)} /></label>
    {query.trim() && <div className="br-row">{matches.length ? matches.map(c =>
      <button key={c.property} aria-pressed={c === item} onClick={() => { choose(c); compare(false) }}>{c.property} · {c.label}</button>) :
      <small>暂未收录。试试 width、margin、opacity 或 color。</small>}</div>}
  </Lab>
}

export function Motion() {
  const [distance, move] = useState(0)
  const [slow, speed] = useState(false)
  return <Lab title="同样向右移动 60px">
    {[true, false].map(margin => <div className="br-motion" key={String(margin)}>
      <small>{margin ? 'margin-left' : 'transform'}</small>
      <div><b style={{ transitionDuration: slow ? '1.6s' : '.35s', ...(margin ? { marginLeft: distance } : { transform: `translateX(${distance}px)` }) }}>
        <Can /></b><span style={{ transitionDuration: slow ? '1.6s' : '.35s' }}>¥12</span></div>
    </div>)}
    <div className="br-row">
      <button className="br-action" onClick={() => move(distance ? 0 : 60)}>{distance ? '回到原位' : '同时向右移'}</button>
      <button aria-pressed={slow} onClick={() => speed(!slow)}>慢动作</button>
    </div>
    <div className="br-status">看右边的价签。上面一罐挤动了它，下面一罐只移走了自己的画面。</div>
  </Lab>
}
