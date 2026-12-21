import { useRef, useState } from 'react'
import { Hand, Layers, PackageOpen, Printer, RotateCcw, X } from 'lucide-react'
import Computer from './Computer'
import { modules, type Module } from './inventory'
import { bay, disconnected, height, keys, sleeves, sockets, width, type Assembly, type Display } from './assembly'
import { useAssemblyDrag } from './useAssemblyDrag'
import { sourceUrl } from './evidence'
import s from './Machine.module.css'

type Props = {
  part: Module
  choose: (part: Module) => void
  installed: Assembly
  bulk: boolean
  touched: boolean
  fit: (id: Module, on: boolean) => void
  fitAll: (on: boolean) => void
  display: Display
  like: (i: number) => void
  advance: () => void
  trials: string[]
}
const left = (x: number) => 100 * x / width + '%'
const top = (y: number) => 100 * y / height + '%'
const tags = { react: 'React', mdx: 'MDX', static: 'HTML', assets: '仪表', assistant: '千问' }

export default function Machine({ part, choose, installed, bulk, touched, fit, fitAll, display, like, trials, advance }: Props) {
  const [closed, close] = useState(false)
  const slip = useRef<HTMLDialogElement>(null)
  const { figure, motion, handlers } = useAssemblyDrag(fit)
  const { likes } = display
  const missing = keys.filter(id => !installed[id])
  const complete = !missing.length
  const active = motion?.id ?? part
  const preview = motion ? { ...installed, [motion.id]: motion.dock } : installed
  const live = installed.react && installed.mdx
  function feedback() {
    if (motion) {
      const hint = motion.dock ? '松手装回 ' : installed[active] ? '松手拆下 ' : '拖到亮起的插槽 · '
      return hint + sleeves[active]
    }
    if (missing.length === keys.length) return '阿橘睡着了，试试先插入 MDX 卡带'
    if (closed) return complete ? '打开机盖可以拆装零件' : '点托盘装回零件'
    if ((part === 'react' || part === 'static') && !installed.mdx) return disconnected.mdx
    if (part === 'react' && !live && !installed.static) return '没有静态正文，也没有脚本绘制页面'
    if (!installed[part]) return disconnected[part]
    if (!complete) return '点托盘装回，或拖回对应插槽'
    return part === 'react' ? '拖出零件拆下 · 点屏幕给猫点赞' : '拖出零件拆下 · 点屏幕换一组示例'
  }

  return <div className={s.bench} data-closed={closed} data-module={active} data-drag={motion?.id} data-bulk={bulk}>
    <div className={s.grid} aria-hidden><i/><i/><i/><i/></div>
    <div ref={figure} className={s.figure}>
      <Computer {...{ display, closed, motion }} part={active} installed={preview} celebrate={complete && touched} />
      {part === 'react' ? ['阿橘', '芝麻'].map((name, i) =>
        <button type="button" key={name} className={s.touch} data-key={i} disabled={!live}
          aria-label={'给' + name + '点赞'} onClick={() => like(i)} />)
        : <button type="button" className={s.touch} data-key="screen"
          aria-label={installed[part] ? '切换屏幕示例' : '从屏幕装回 ' + modules[part]}
          onClick={() => installed[part] ? advance() : fit(part, true)} />}
      <button type="button" className={s.touch} data-key="2" disabled={part === 'react' && !live}
        aria-label={part === 'react' ? '按机身爱心给阿橘点赞' : '返回两只猫'}
        onClick={() => part === 'react' ? like(0) : choose('react')} />
      {!closed && keys.map(id => {
        const { x, y, w, h } = sockets[id]
        return <button type="button" key={id} className={s.hit} data-layer={id}
          aria-label={(installed[id] ? '查看 ' : '装入插槽 ') + modules[id]}
          style={{ left: left(x), top: top(y), width: left(w), height: top(h) }}
          data-vacant={!installed[id]}
          {...handlers(id, installed[id] ? 'slot' : 'vacant', () => installed[id] ? choose(id) : fit(id, true))} />
      })}
      {!closed && keys.map((key, i) => <button type="button" key={'pin-' + key} className={s.pin}
        style={{ left: left(sockets[key].pinX), top: top(sockets[key].pinY) }} onClick={() => choose(key)}
        aria-label={'选择部件 ' + modules[key]} aria-pressed={key === part}>
        <span>0{i + 1}</span>
      </button>)}
      {keys.map(id => <button type="button" className={s.bay} key={'tray-' + id} data-bay={id}
        data-vacant={installed[id]} style={{ left: left(bay(id).x) }}
        aria-label={(installed[id] ? '移入托盘 ' : '从托盘装回 ') + modules[id]}
        {...handlers(id, installed[id] || closed ? 'vacant' : 'tray', () => fit(id, !installed[id]))}>
        {installed[id] ? <span>↓ {tags[id]}</span> : tags[id]}
      </button>)}
    </div>
    <div className={s.status} role="status">
      <Hand size={15} aria-hidden/>{feedback()}
    </div>
    <div className={s.tools}>
      <button type="button" aria-expanded={!closed} onClick={() => close(!closed)}><Layers size={16} aria-hidden />{closed ? '打开机盖' : '合上机盖'}</button>
      <button type="button" onClick={() => { close(false); fitAll(!complete) }}>
        {complete ? <PackageOpen size={16} aria-hidden/> : <RotateCcw size={16} aria-hidden/>}
        {complete ? '全部拆下' : '全部装回'}
      </button>
      <button type="button" aria-haspopup="dialog" onClick={() => slip.current?.showModal()}><Printer size={16} aria-hidden />打印清单</button>
    </div>
    <dialog ref={slip} className={s.receipt} aria-label="本页清单" onClick={e => {
      if (e.target === e.currentTarget) e.currentTarget.close()
    }}>
      <div>
        <button type="button" aria-label="收起清单" onClick={() => slip.current?.close()}><X size={20}/></button>
        <strong>JZ–01 / 本页清单</strong>
        <p>jayzou.me/inside/</p>
        <a href={sourceUrl('pages/inside/Index.mdx')} target="_blank" rel="noreferrer">pages/inside/Index.mdx ↗</a>
        <hr />
        <p>SidePages 印好正文和零件表，React 接管按钮。SVG 绘制零件，Pointer Events 追踪拖拽，CSS 负责回弹。</p>
        <p>当前部件 {modules[part]}<br/>机盖状态 {closed ? '合上' : '打开'}</p>
        <p>托盘 {missing.map(id => sleeves[id]).join('、') || '空 · 全部就位'}</p>
        <p>阿橘 ♥ {likes[0]} 芝麻 ♥ {likes[1]}</p>
        <p>试过的操作 {trials.join('、') || '等你动手'}</p>
        <hr />
        <strong>本页演示调用模型 0 次</strong>
        <p>只统计本页实验。离开页面后清空。</p>
        <i aria-hidden />
      </div>
    </dialog>
  </div>
}
