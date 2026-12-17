import { Fragment, useContext, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Map, X } from 'lucide-react'
import { articleHeadingsContext } from '../../articleHeadingsContext'
import { lessonMode } from '../event-loop/lessonMode'
import { changes, stages, stageFor, type Stage } from './pipeline'
import { Pick, Player } from './Lab'

type Entry = { button: HTMLElement; stage?: string }
type Props = { amount: number; reserve: boolean; target?: Entry; open: (target?: Entry) => void }
const routes = ['第一次打开', '修改页面', '页面为什么慢'] as const
const issues: Stage[] = ['页面空白', '按钮跳动', '动画卡顿']
const steps: Stage[] = ['HTML', 'DOM', 'CSS', 'CSSOM', '样式', '布局', '绘制', '合成', '屏幕']
const links: Partial<Record<Stage, string>> = {
  DOM: '标签嵌套关系变成父子节点。', CSSOM: '选择器和声明解析成浏览器可读的规则。',
  样式: '给 DOM 元素匹配 CSS 规则，计算最终样式。', 布局: '根据样式构造布局框，按可用空间安排每个框。',
  绘制: '知道按钮在哪里以后，还要决定它的颜色、文字和边框怎么画。',
  合成: '绘制指令经光栅化得到像素。能复用的部分就不必反复画。',
  屏幕: '提交准备好的画面，等待显示设备呈现。',
}

function Sample({ node, changed, amount }: { node: Stage; changed: boolean; amount: number }) {
  const quantity = changed && node === 'DOM' ? amount + 1 : amount
  if (node === 'HTML') return <code>{changed ? '<section><h2>阿橘汽水</h2>' : '<section>'}</code>
  if (node === 'CSS' || node === 'CSSOM') {
    const enabled = node === 'CSS' ? changed : !changed
    return <span className="br-chip" data-on={enabled}>{enabled ? '.checkout · 橙色' : 'button · 灰色'}</span>
  }
  if (node === '页面空白') return <span>样式表 {changed ? '2200' : '600'} ms · 商品 {changed ? '还在等' : '可显示'}</span>
  if (node === '动画卡顿') return <span>{changed ? '读 读 读 → 写 写 写' : '读 写 → 读 写 → 读 写'}</span>
  if (node === '屏幕') return <span>DOM · {changed ? '提交订单 → 结算中 → 完成' : '提交订单'}<br />屏幕 · {changed ? '提交订单 → 完成' : '提交订单'}</span>
  if (node === '按钮跳动') return <span>图片到达 → {changed ? '预留区域填满 · 位移 0px' : '按钮被推开 ↓'}</span>
  return <div className="br-mini">
    <span>{quantity} 罐 · ¥{quantity * 12}</span>
    <div>{(node === '样式' || node === '布局') && !changed && <small>运费提示</small>}
      <span className="br-chip" data-on={!(node === '绘制' && changed)}>去结算</span></div>
    {node === '合成' && <span style={{ transform: changed ? 'translateX(-24px)' : '' }}>特价</span>}
  </div>
}

function Diagram({ initial, amount, reserve, close: dismiss }: {
  initial: Stage; amount: number; reserve: boolean; close: () => void
}) {
  const modal = useRef<HTMLDialogElement>(null)
  const [path, choose] = useState<typeof routes[number]>(issues.includes(initial) ? routes[2] : routes[0])
  const [node, select] = useState(initial)
  const [edge, connect] = useState('')
  const [manual, pause] = useState(0)
  const [tried, flip] = useState(false)
  const [sample, apply] = useState<typeof changes[number]>(amount >= 3 ? reserve ? changes[12] : changes[6] : changes[0])
  const [step, seek] = useState(steps.indexOf(initial) < 0 ? 0 : steps.indexOf(initial))
  const [anchor, english, explain, action, after] = stages[node]
  const modifying = path === routes[1]
  useEffect(() => {
    const dialog = modal.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  function close() {
    modal.current?.close()
    dismiss()
  }
  function show(stage: Stage, from = '', replay = false) {
    if (!replay) pause(n => n + 1)
    select(stage); connect(from); flip(false)
    seek(Math.max(0, steps.indexOf(stage)))
  }
  function lane(items: Stage[]) {
    return <div className="br-lane">{items.map((item, i) => {
      const from = items[i - 1]
      const skip = modifying && (sample.skip === 3 ? ['样式', '布局', '绘制'].includes(item) : sample.skip === 1 && item === '布局')
      const lit = path === routes[0] && steps.indexOf(item) < step
      return <Fragment key={item}>
        {i > 0 && <button className="br-edge" aria-label={from + ' 到 ' + item} aria-pressed={edge === from && item === node}
          onClick={() => show(item, from)}>→</button>}
        <button aria-label={item} aria-pressed={!edge && item === node} data-lit={lit} data-skip={skip} onClick={() => show(item)}>
          {item}{skip && <small>可复用</small>}
        </button>
      </Fragment>
    })}</div>
  }
  return <dialog ref={modal} className="br-lab br-atlas" aria-label="浏览器全景图"
    onCancel={e => { e.preventDefault(); close() }} onClick={e => { if (e.currentTarget === e.target) close() }}>
    <div className="br-inside">
      <div className="br-head"><strong><Map size={18} /> 浏览器全景图</strong><button aria-label="关闭全景图" onClick={close}><X size={18} /></button></div>
      <Pick label="观察路径" options={routes} value={path} onPick={v => {
        choose(v); show(v === routes[0] ? 'HTML' : v === routes[1] ? '样式' : issues[0])
      }} />
      {path === routes[2] ? <>
        <small>选一个现象，看看哪里出了问题。</small>
        <div className="br-row">{issues.map(v =>
          <button key={v} aria-pressed={v === node} onClick={() => show(v)}>{v}</button>)}</div>
      </> : <>
        {modifying ? <>
          <small>开场订单 · {amount} 罐，¥{amount * 12}。选择一次改动，查看典型路径。</small>
          <div className="br-row">{changes.filter(c => ['background-color', 'width', 'transform', 'display', 'visibility'].includes(c.property)).map(c =>
            <button key={c.property} aria-pressed={c === sample} onClick={() => {
              apply(c); show(c.skip === 3 ? '合成' : c.skip ? '绘制' : '布局')
            }}>{c.label}</button>)}</div>
        </> : <>
          <div className="br-source">{lane(['HTML', 'DOM'])}{lane(['CSS', 'CSSOM'])}</div>
          <button className="br-edge" aria-pressed={edge === 'DOM + CSSOM'} onClick={() => show('样式', 'DOM + CSSOM')}>↓ 匹配样式规则 ↓</button>
        </>}
        {lane(['样式', '布局', '绘制', '合成'])}
        <button className="br-edge" aria-pressed={edge === '合成'} onClick={() => show('屏幕', '合成')}>↓ 提交画面</button>
        {lane(['屏幕'])}
        {modifying ? <div className="br-status">{sample.note}</div> :
          <Player key={manual} step={step} end={steps.length - 1} setStep={n => show(steps[n], '', true)} label="全景进度" />}
      </>}
      <div className="br-mapnote" aria-live="polite">
        <b>{edge && edge + ' → '}{node} · {english}</b>
        <div>{edge ? links[node] : explain}</div>
        {!edge && <><div className="br-payload" aria-label="示例"><Sample node={node} changed={tried} amount={amount} /></div>
          <button onClick={() => { pause(n => n + 1); flip(!tried) }}>{tried ? '还原' : action}</button>
          {tried && <div className="br-answer">{after}</div>}</>}
        <a href={'#heading-' + anchor} onClick={() => {
          close()
          const heading = document.getElementById('heading-' + anchor)
          if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }) }
        }}>去正文试试 →</a>
      </div>
    </div>
  </dialog>
}

export function AtlasEntry({ target, amount, reserve, open }: Props) {
  const { activeId, headings } = useContext(articleHeadingsContext)
  const [menus, setMenus] = useState<{ side: Element; top: Element }>()
  const mode = useContext(lessonMode)
  useEffect(() => {
    if (!headings.length) return
    const side = document.querySelector('.content-with-toc > .toc')
    const top = document.querySelector('main .article-actions')
    if (side && top) setMenus({ side, top })
  }, [headings])
  if (mode === 'read') return null
  const here = stageFor(activeId)
  return <>
    {menus && createPortal(<button className="br-rail" onClick={e => open({ button: e.currentTarget })}>
      <b><Map size={16} /> 浏览器全景图 ↗</b>
      <span>代码 → 布局 → 屏幕</span>
      <span>当前 · {here}</span>
    </button>, menus.side)}
    {menus && createPortal(<button className="article-action br-mobile" onClick={e => open({ button: e.currentTarget })}>全景图</button>, menus.top)}
    {target && <Diagram initial={steps.find(name => name === target.stage) ?? here} amount={amount} reserve={reserve}
      close={() => { open(); target.button.focus({ preventScroll: true }) }} />}
  </>
}
