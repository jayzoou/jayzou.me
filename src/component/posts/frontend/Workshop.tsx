import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ExploreEntry } from '../../../lib/explore/entry'
import { articleHeadingsContext } from '../../articleHeadingsContext'
import { lessonMode } from '../event-loop/lessonMode'
import { Can } from '../vue/Can'
import { Lab, Slider } from './Lab'
import { schedule } from './timing'

export function Batching() {
  const board = useRef<HTMLDivElement>(null)
  const [count, set] = useState(100)
  const [times, record] = useState<[number?, number?]>([])
  function run(batch: boolean) {
    const root = board.current
    if (!root) return
    const cards = Array.from(root.children).filter(c => c instanceof HTMLElement)
    for (const card of cards) card.style.width = ''
    const ready = root.offsetHeight
    if (!ready) return
    const start = performance.now()
    const widths = batch ? cards.map(card => card.offsetWidth) : []
    cards.forEach((card, i) => {
      const width = batch ? widths[i] : card.offsetWidth
      card.style.width = width + 3 + 'px'
    })
    // Include the last pending layout in either measurement.
    if (!root.offsetHeight) return
    const elapsed = performance.now() - start
    record(batch ? [times[0], elapsed] : [elapsed, times[1]])
  }
  return <Lab title="把每张小卡加宽 3px" kind="本机测量">
    <div className="br-board" ref={board} aria-hidden="true">{Array.from({ length: count }, (_, i) => <i key={i} />)}</div>
    <Slider label="商品数量" min={20} max={200} step={20} unit=" 张" value={count} change={n => { set(n); record([]) }} />
    <div className="br-pair">{['交替读写', '先读后写'].map((label, i) =>
      <div key={label}>
        <button onClick={() => run(i === 1)}>{label}</button>
        <small>{i ? '读 读 读 → 写 写 写' : '读 写 → 读 写 → 读 写'}</small>
        <b role="status">{times[i] === undefined ? '待运行' : times[i].toFixed(2) + ' ms'}</b>
      </div>)}</div>
    <small>比较同一批元素的读写耗时，包含末尾的几何读取。受设备、计时精度和当前负载影响，建议多试几次。</small>
  </Lab>
}

const fixes = ['延迟执行脚本', '给图片留位置', '用位移做动画', '批量读写', '每张卡都提示分层']
function MiniShop({ reserved, transform, loaded, opened }: {
  reserved: boolean; transform: boolean; loaded: boolean; opened: boolean
}) {
  const slot = useRef<HTMLDivElement>(null)
  const [shift, save] = useState(0)
  const mode = useContext(lessonMode)
  useLayoutEffect(() => {
    if (slot.current && mode === 'interactive') save(reserved ? 0 : slot.current.offsetHeight)
  }, [reserved, loaded, mode])
  return <div className="br-repair">
    <div className="br-shop">
      <div ref={slot} className="br-photo" data-full={reserved || loaded}>{loaded && <Can />}</div>
      <b>阿橘汽水 · ¥12</b>
      <div className="br-open" data-transform={transform} data-open={opened}>去结算</div>
    </div>
    <small role="status">图片{loaded ? '已到达' : '加载中'} · 按钮下移 {shift}px</small>
  </div>
}

export function Workshop() {
  const [chosen, choose] = useState<boolean[]>([])
  const [original, compare] = useState(false)
  const [loaded, load] = useState(true)
  const [opened, open] = useState(false)
  const mode = useContext(lessonMode)
  useEffect(() => {
    if (loaded || mode === 'read') return
    const timer = window.setTimeout(() => load(true), 1100)
    return () => clearTimeout(timer)
  }, [mode, loaded])
  const [defer = false, reserve = false, transform = false, batch = false, layers = false] = original ? [] : chosen
  const timing = schedule(defer ? 'defer' : '普通脚本', 6, 14, 4, 2)
  const pressure = (batch ? 1 : 4) + (transform ? 0 : 3)
  return <Lab title="这次你来改小店" kind="加载与压力模拟 · 位移实测">
    <div className="br-pair">
      <MiniShop reserved={reserve} transform={transform} loaded={loaded} opened={opened} />
      <div className="br-fixes">{fixes.map((label, i) =>
        <label key={label}><input type="checkbox" checked={!!chosen[i]} onChange={e => {
          const next = [...chosen]
          next[i] = e.target.checked
          choose(next); compare(false)
        }} />{label}</label>)}</div>
    </div>
    <div className="br-row">
      <button onClick={() => load(false)} disabled={!loaded}>重新加载</button>
      <button onClick={() => open(!opened)}>{opened ? '收起购物车' : '打开购物车'}</button>
      <button aria-pressed={original} onClick={() => compare(!original)}>{original ? '看我的方案' : '看原版'}</button>
      <button onClick={() => { choose([]); compare(false); open(false); load(true) }}>重置</button>
    </div>
    <div className="br-meter">
      <span>首屏等待</span><i style={{ width: timing.first / 26 * 100 + '%' }} /><b>{timing.first * 100} ms</b>
      <span>位置变化</span><i style={{ width: reserve ? 0 : '100%' }} /><b>{reserve ? '稳定' : '跳动'}</b>
      <span>布局压力</span><i style={{ width: pressure / 7 * 100 + '%' }} /><b>{pressure > 4 ? '频繁' : pressure > 1 ? '减少' : '较低'}</b>
    </div>
    <div className="br-status" role="status">{original ? '原版 · 图片一来就挤开按钮，脚本也挡住了解析。' :
      !defer ? '试试让两个脚本按顺序等到解析完成再执行。' :
      !reserve ? '首屏更早出现了。重新加载，看看图片把谁挤走了。' :
      !transform ? '按钮稳住了。试试让购物车从侧边移进来，不改变排版。' :
      !batch ? '还有一处重复劳动。能先读完所有尺寸再写入吗？' : '小店改好了！再看一次原版，比较前后的差异。'}
      {layers && ' 给每张卡都加 will-change 可能消耗更多内存，也没有消除重复读写。'}</div>
    <small>首屏沿用上一组默认网络样本。布局压力按是否改变排版、是否交替读写分档，不代表实际帧率。</small>
  </Lab>
}

function MeasureHeading({ id, close }: { id: string; close: () => void }) {
  const [info, show] = useState('')
  useEffect(() => {
    const heading = document.getElementById(id)
    if (!heading) return
    heading.classList.add('br-inspected')
    const update = () => {
      const r = heading.getBoundingClientRect()
      show(`${heading.localName} · ${Math.round(r.width)} × ${Math.round(r.height)}px · 字号 ${getComputedStyle(heading).fontSize} · 距视口顶部 ${Math.round(r.top)}px`)
    }
    const observer = new ResizeObserver(update)
    observer.observe(heading)
    window.addEventListener('scroll', update, { passive: true })
    update()
    return () => {
      window.removeEventListener('scroll', update)
      heading.classList.remove('br-inspected')
      observer.disconnect()
    }
  }, [id])
  return createPortal(<div className="br-ruler"><span>{info}</span><button onClick={close}>结束观察</button></div>, document.body)
}

export function Inspect() {
  const explore = useContext(ExploreEntry)
  const { headings } = useContext(articleHeadingsContext)
  const mode = useContext(lessonMode)
  const [id, select] = useState('')
  const trigger = useRef<HTMLButtonElement>(null)
  function close() {
    select('')
    trigger.current?.focus()
  }
  return <Lab title="换成你正在读的这篇文章" kind="本站实测">
    <button className="br-action" onClick={e => explore(e.currentTarget, 'article')}>拆开当前页面 ↗</button>
    <details><summary>量一量正文里的标题</summary>
      <div className="br-row">{headings.filter(h => h.level === 2).map(h =>
        <button key={h.id} onClick={e => {
          trigger.current = e.currentTarget
          select(h.id)
          const target = document.getElementById(h.id)
          target?.scrollIntoView({ block: 'center' })
          target?.focus({ preventScroll: true })
        }}>{h.text}</button>)}</div>
    </details>
    {id && mode === 'interactive' && <MeasureHeading id={id} close={close} />}
  </Lab>
}
