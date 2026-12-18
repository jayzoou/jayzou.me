import { useContext, useLayoutEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, Braces, Check, CodeXml, Monitor, Minus, Plus, RotateCcw, Store } from 'lucide-react'
import { usePlayer } from '../algorithm/usePlayer'
import { Can } from '../vue/Can'
import { Choices, Header, Lab, Player, Source } from './Controls'
import { session, useSamples } from './session'
import { clickEnd } from './replay'
import { Heading2 } from '../../HeadingAnchor'

const parts = ['JavaScript', 'Vue', '浏览器'] as const
const checkpoints = [1, 3, 4]
const topics = [
  ['/posts/js_core/#heading-14', '事件循环与微任务'],
  ['/posts/vue/#heading-5', 'Vue 怎样合并更新'],
  ['/posts/frontend/rendering/#heading-26', '浏览器什么时候画'],
]
const stages = {
  样式: '浏览器需要知道文字的颜色和字号。没变的样式可以复用。',
  布局: '如果新文字改变了占位，就要重新计算受影响的尺寸和位置。',
  绘制: '记录需要重画的文字，再把绘制指令变成像素。',
  合成: '把准备好的图层拼起来，提交新的一帧。',
}
type Stage = keyof typeof stages

function Rendering() {
  const [stage, select] = useState<Stage>('绘制')
  return <div className="cs-detail">
    <Choices label="典型渲染路径" values={Object.keys(stages) as Stage[]} current={stage} select={select}/>
    <span>{stages[stage]}</span>
  </div>
}

function Prediction({ from, to }: { from: number; to: number }) {
  const [choice, choose] = useState<string>()
  return <div className="cs-detail">
    只知道 nextTick 已完成，能确定顾客看见了几罐吗？
    <Choices label="顾客看见了几罐" values={[String(from), String(to), '不一定']} current={choice} select={choose}/>
    {choice && <span role="status">{choice === '不一定' ? '答对了。' : '还不能确定。'}nextTick 能确认 DOM 更新，无法确认画面已经呈现。</span>}
  </div>
}

function Shop({ amount, change, reset, replay, ready }: {
  amount: number; change: (value: number) => void; reset: () => void; replay: () => void; ready: boolean
}) {
  return <Lab title="阿橘的小店" extra="cs-shop">
    <div className="cs-header"><span><Store size={17}/>阿橘的小店</span>
      <button aria-label="重置购物车" onClick={reset}><RotateCcw size={16}/></button>
    </div>
    <div className="cs-counter">
      <div className="cs-art"><Can/></div>
      <div className="cs-product">
        <strong>阿橘汽水</strong><small>¥12 / 罐</small>
        <div className="cs-add">
          <button aria-label="减一罐" disabled={amount === 1} onClick={() => change(amount - 1)}><Minus size={18}/></button>
          <b key={amount}>{amount}</b>
          <button aria-label="加一罐" disabled={amount === 9} onClick={() => change(amount + 1)}><Plus size={22}/></button>
        </div>
        <div aria-live="polite">小计 <b>¥{amount * 12}</b></div>
      </div>
    </div>
    <div className="cs-invite">{ready ?
      <button className="cs-primary" onClick={replay}>放慢刚才的点击 <ArrowDown size={16}/></button> :
      <span>点一下 <b>＋</b>，看看数字是怎么变的。</span>}</div>
  </Lab>
}

export function Click({ children }: { children: ReactNode }) {
  const { replay } = useContext(session)
  const seed = replay?.lab === 'click' ? replay : undefined
  const [cart, set] = useState<{ from: number; to: number }>()
  const { from, to } = cart ?? { from: 1, to: 2 }
  const amount = cart?.to ?? 1
  const { rows, status } = useSamples(from, to, false, Number(!!cart))
  const player = usePlayer(clickEnd, 0, 1800)
  const { go } = player
  useLayoutEffect(() => {
    set(seed)
    go(seed?.step ?? 0)
  }, [seed, go])
  const step = player.index
  const stage = step < 2 ? 0 : step < 4 ? 1 : 2
  const record = rows?.[step === 0 ? 0 : step < 3 ? 1 : 2]
  const data = record?.state ?? (step ? to : from)
  const dom = record?.dom ?? (step < 3 ? from : to)
  const screen = step < clickEnd ? from : dom
  const notes = [
    ['点击之前', '三个地方写的都是 ' + from + '。点播放，或拖动滑块。'],
    ['函数改了数量', '加减按钮的处理函数把数据改成了 ' + data + '。马上读 DOM，里面还是 ' + dom + '。'],
    ['组件在排队', '数量和小计都用到了这个数。Vue 把组件更新放进队列，等这段同步代码执行完。'],
    ['DOM 已经改好', 'Vue 在微任务里更新了文字。现在读 DOM 是 ' + dom + '，画面还可能停在 ' + screen + '。'],
    ['浏览器准备画面', '有了渲染机会，浏览器按需计算样式和布局，准备绘制与合成。'],
    ['顾客看到了变化', '新的一帧呈现了。现在三个数终于又相同了。'],
  ]
  const [title, note] = notes[step]
  const columns = [
    { name: '数据', icon: Braces, value: data, price: data * 12 },
    { name: 'DOM', icon: CodeXml, value: dom, price: dom * 12 },
    { name: '画面', icon: Monitor, value: screen, price: screen * 12 },
  ]
  function slowDown() {
    const target = document.getElementById('heading-2')
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (target) {
      target.tabIndex = -1
      target.focus({ preventScroll: true })
      target.scrollIntoView({ behavior: reduce ? 'instant' : 'smooth' })
    }
    if (reduce) player.go(1)
    else player.start()
  }
  return <>
    <Shop amount={amount} change={to => { set({ from: amount, to }); player.go(0) }}
      reset={() => { set(undefined); player.go(0) }} ready={!!cart} replay={slowDown}/>
    <Heading2 id="heading-2">{'02　把这次点击放慢'}</Heading2>
    <p>盯住三个数。JavaScript 记着的数量、DOM 里写着的文字、顾客看到的画面，哪个先变？</p>
    <Lab title="一次点击的慢动作" extra="cs-replay">
      <Header label={from + ' → ' + to + ' 罐'} replay={{ lab: 'click', from, to, step }}/>
      <div className="cs-stages" role="group" aria-label="跳到一个阶段">
        {parts.map((name, i) => <button key={name} aria-pressed={stage === i} onClick={() => player.go(checkpoints[i])}>
          {stage > i && <Check size={13}/>}{name}
        </button>)}
      </div>
      <div className="cs-columns">
        {columns.map(({ name, icon: Icon, value, price }, i) =>
          <div key={name} data-new={value === to}>
            <span><Icon size={16}/>{name}</span><b key={value}>{value}</b>
            <small>¥{price}{i === 2 ? ' · 示意' : ''}</small>
          </div>)}
      </div>
      <Player player={player} label="点击回放进度" moment={title}/>
      <div role="status" className="cs-note"><strong>{title}</strong>{note}</div>
      {step === 2 && <div className="cs-queue">数量 {data} → 更新商品行 → ¥{data * 12}</div>}
      {step >= 4 && <Rendering/>}
      <div className="cs-foot"><small>{status} · 画面示意</small>
        <Link to={topics[stage][0]}>{topics[stage][1]} ↗</Link>
      </div>
    </Lab>
    <Source line={[1, 2, 3, 5][step]} title="看看两次读取的代码">{children}</Source>
    <Lab title="判断画面" extra="cs-question"><Prediction key={from + '-' + to} from={from} to={to}/></Lab>
  </>
}
