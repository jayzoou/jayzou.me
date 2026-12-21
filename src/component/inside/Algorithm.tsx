import { lazy, useRef, useState, type ComponentType } from 'react'
import { createPortal } from 'react-dom'
import { useModalDialog } from '../../lib/useModalDialog'
import { MDXProvider } from '@mdx-js/react'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { mapOpen, usePlayer } from '../posts/algorithm/usePlayer'
import { useScrollEdges } from '../../lib/useScrollEdges'
import Scene, { type ExampleProps } from './Scene'
import { pin, spotPath } from './scenes'
import { Link } from 'react-router-dom'
import s from './Guide.module.css'
import x from './Examples.module.css'
import c from './Details.module.css'

const Code = lazy(import.meta.glob<{ default: ComponentType }>('./PriceCode.mdx')['./PriceCode.mdx'])
const prices = [70, 90, 100, 100, 150, 200, 200, 220, 260]
function trace() {
  const steps = []
  let left = 0, right = prices.length - 1, answer = prices.length
  while (left <= right) {
    const mid = Math.floor((left + right) / 2)
    const match = prices[mid] >= 100
    steps.push({ left, right, mid, line: match ? 3 : 5, text: prices[mid] + (match ? ' 元符合，向左找更早的一件。' : ' 元不够，排除它和左边。') })
    if (match) {
      answer = mid
      right = mid - 1
    } else left = mid + 1
  }
  steps.push({ left: answer, right: answer, mid: answer, line: 0, text: '找到了，第 ' + (answer + 1) + ' 件是第一件至少 100 元的商品。' })
  return steps
}
const steps = trace()

function StepMap({ trigger, current, close }: {
  trigger: HTMLButtonElement; current: number; close: (destination?: number) => void
}) {
  const ref = useModalDialog(trigger)
  return createPortal(<dialog ref={ref} className={c.dialog} aria-label="二分查找步骤全景"
    onCancel={e => { e.preventDefault(); close() }}
    onClick={e => { if (e.target === e.currentTarget) close() }}>
    <div>
      <header><strong>步骤全景</strong><button type="button" onClick={() => close()}>关闭</button></header>
      {steps.map((step, i) => <button key={i} type="button" aria-current={i === current ? 'step' : undefined} onClick={() => close(i)}>
        <b>0{i + 1}</b>
        <span>{step.line ? '比较第 ' + (step.mid + 1) + ' 件' : '确定答案'}<small>{step.text}</small></span>
      </button>)}
    </div>
  </dialog>, document.body)
}

export default function Algorithm(props: ExampleProps & { paused: boolean }) {
  return <mapOpen.Provider value={props.paused}><Playback {...props}/></mapOpen.Provider>
}

function Playback(props: ExampleProps & { paused: boolean }) {
  const { topic, choose, paused } = props
  const player = usePlayer(steps.length - 1)
  const frame = steps[player.index]
  const [trigger, show] = useState<HTMLButtonElement>()
  const [compact, resize] = useState(false)
  const source = useRef<HTMLPreElement>(null)
  const { scrollable, moreAfter } = useScrollEdges(source)
  function next() { player.go(player.done ? 0 : player.index + 1) }
  const action = topic.id === 'overflow' ? <button className={s.action} type="button"
    onClick={() => source.current?.scrollTo({ left: moreAfter ? source.current.scrollWidth : 0 })} disabled={!scrollable}>
    {scrollable ? moreAfter ? '滑到行尾' : '回到行首' : '当前宽度可以读完'}</button>
    : <button type="button" className={s.action} onClick={next}>{player.done ? '重新开始' : '推进一步'}</button>
  return <Scene {...props} controls={action} hint="试试倒放，观察数组和代码" extra={<Link to={spotPath('math')}>看中点公式 →</Link>}>
    <div className={s.mast}><strong>二分查找 · {player.index + 1} / {steps.length}</strong>
      <button className={c.small} {...pin('panorama', props)} aria-haspopup="dialog" onClick={e => {
        player.go(player.index)
        choose('panorama')
        show(e.currentTarget)
      }}>步骤全景</button>
    </div>
    {trigger && <StepMap trigger={trigger} current={player.index} close={destination => {
      if (destination !== undefined) player.go(destination)
      show(undefined)
    }}/>}
    <div className={x.body}>
      <h2>第一件至少 100 元的商品</h2>
      <div className={x.prices}>{prices.map((price, i) => <span key={i} data-mid={frame.mid === i}
        data-out={i < frame.left || i > frame.right}>{price}</span>)}</div>
      <p aria-live="polite">{frame.text}</p>
      <div className={x.player} data-pin="rewind" data-selected={topic.id === 'rewind'}>
        <button type="button" disabled={!player.index} onClick={() => { choose('rewind'); player.go(player.index - 1) }}><ChevronLeft size={16}/>上一步</button>
        <button type="button" disabled={paused} onClick={() => { choose('rewind'); player.toggle() }}>{player.playing ? <><Pause size={15}/>暂停</> : <><Play size={15}/>播放</>}</button>
        <button type="button" onClick={() => { choose('rewind'); next() }}>{player.done ? '重来' : '下一步'}<ChevronRight size={16}/></button>
      </div>
      <div className={x.source + ' code-block'} data-line={frame.line} data-narrow={compact}>
        <div className="code-bar">JS {scrollable && <small>{moreAfter ? '横滑 →' : '← 横滑'}</small>}
          <button {...pin('overflow', props)} onClick={() => { choose('overflow'); resize(!compact) }}>{compact ? '展开' : '收窄'}</button>
        </div>
        <pre ref={source} tabIndex={0} aria-label="二分查找代码，按回车推进" data-pin="lines" data-selected={topic.id === 'lines'}
          onClick={() => { choose('lines'); next() }} onKeyDown={e => { if (e.key === 'Enter') { choose('lines'); next() } }}>
          <MDXProvider components={{ pre: ({ children }) => <>{children}</> }}><Code/></MDXProvider>
        </pre>
      </div>
    </div>
  </Scene>
}
