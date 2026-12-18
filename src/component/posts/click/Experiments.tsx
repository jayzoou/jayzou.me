import { useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Check, ShoppingBag } from 'lucide-react'
import { NumberTree } from '../dom/LiveTree'
import { usePlayer } from '../algorithm/usePlayer'
import { Can } from '../vue/Can'
import { Choices, Header, Lab, Player, Source } from './Controls'
import { session, useSamples } from './session'
import { orderFrames, orderModes, type OrderMode } from './replay'

const batches = ['同步加三次', '每次等更新'] as const
const guesses = ['1 次', '3 次'] as const
const headings = ['时刻', '数据', 'DOM', '组件更新']

// Once a run finishes, switching variants compares their final results directly.
function useComparison<T>(initial: T, step: number, end: (value: T) => number) {
  const [value, select] = useState(initial)
  const player = usePlayer(end(value), step, 1450)
  const { go, last } = player
  const compare = useRef(false)
  useLayoutEffect(() => {
    if (compare.current) go(last)
    compare.current = false
  }, [value, go, last])
  function change(next: T) {
    if (value === next) return
    compare.current = player.done
    select(next)
    go(0)
  }
  return { value, change, player }
}

export function Batch({ children }: { children: ReactNode }) {
  const { replay } = useContext(session)
  const seed = replay?.lab === 'batch' ? replay : undefined
  return <BatchRun key={seed ? String(seed.wait) + seed.step : 'start'} initial={seed?.wait}
    step={seed?.step ?? 0}>{children}</BatchRun>
}

function BatchRun({ initial = false, step, children }: { initial?: boolean; step: number; children: ReactNode }) {
  const { value: wait, change, player } = useComparison(initial, step, each => each ? 6 : 4)
  const [guess, choose] = useState<string>()
  const [runs, run] = useState(0)
  const { index, done } = player
  const { rows, status } = useSamples(1, 4, wait, runs)
  const current = wait ? batches[1] : batches[0]
  const frames = Array.from({ length: player.last + 1 }, (_, i) => {
    const writes = wait ? Math.ceil(i / 2) : Math.min(i, 3)
    const updates = wait ? Math.floor(i / 2) : Number(i === 4)
    const flush = i > 0 && (wait ? i % 2 === 0 : i === 4)
    const label = !i ? '开始' : flush ? '更新完成' : '写入 ' + writes
    const sample = rows?.[i] ?? { state: 1 + writes, dom: 1 + updates * (wait ? 1 : 3), updates }
    return { ...sample, label, flush }
  })
  const frame = frames[index]
  const pending = frame.dom !== frame.state
  function start() {
    run(n => n + 1)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) player.go(player.last)
    else player.start(1)
  }
  const summary = !index ? '从 1 罐开始，点击一次加 3 罐。' :
    done ? '写入了 3 次，组件更新了 ' + frame.updates + ' 次。' + (wait ? '每次都等到了新的 DOM。' : '同一个组件的待办更新合并了。') :
    frame.flush ? '这一轮更新完成。下一次写入会再安排一次更新。' :
    pending && !wait && index > 1 ? '数据又变了。队列里已有这个组件，保留一份更新任务就够了。' :
      '数据已写入，DOM 还是 ' + frame.dom + '。组件更新正在排队。'
  return <>
    <Lab title="一次加三罐">
      <Header label={status} replay={{ lab: 'batch', wait, step: index }}/>
      <Choices label="写入方式" values={batches} current={current} select={value => {
        if (current === value) return
        change(value === batches[1])
        choose(undefined)
      }}/>
      <div className="cs-line">
        <Can/><strong>{frame.dom} 罐 · ¥{frame.dom * 12}</strong>
        <button className="cs-primary" onClick={start}>一次加 3 罐</button>
      </div>
      <div className="cs-queue" data-wait={pending}>更新队列
        <span key={index}>{pending ? '商品行 × 1' : '空'}</span>
        <small>示意</small>
      </div>
      <div role="table" aria-label="写入与更新记录" className="cs-table">
        <div role="row">{headings.map(label => <span role="columnheader" key={label}>{label}</span>)}</div>
        {frames.map(({ label, state, dom, updates }, i) =>
          <div role="row" key={i} aria-current={index === i ? 'step' : undefined} data-future={i > index}>
            <span role="cell">{label}</span>
            {[state, dom, updates + ' 次'].map((value, col) =>
              <span role="cell" key={col}>{i > index ? '·' : value}</span>)}
          </div>)}
      </div>
      <Player player={player} label="连加进度" moment={frame.label}/>
      <div role="status" className="cs-note">{summary}</div>
      {!wait && !index && <div className="cs-detail">先猜猜，组件会更新几次？
        <Choices label="猜更新次数" values={guesses} current={guess} select={answer => { choose(answer); start() }}/>
      </div>}
      {done && guess && <small>{guess === frame.updates + ' 次' ? '猜对了！' : '回到第三次写入，看看队列里有几份任务。'}</small>}
    </Lab>
    <Source title="对照两种写法" line={index ? (wait ? 7 + index : 1 + index) : undefined}>{children}</Source>
  </>
}

const options = ['立即完成', '等 nextTick', '等订单返回'] as const

export function Order({ children }: { children: ReactNode }) {
  const { replay } = useContext(session)
  const seed = replay?.lab === 'order' ? replay : undefined
  return <Checkout key={seed ? seed.mode + seed.step : 'start'} initial={seed?.mode}
    step={seed?.step ?? 0}>{children}</Checkout>
}

function Checkout({ initial = 'tick', step, children }: { initial?: OrderMode; step: number; children: ReactNode }) {
  const { value: mode, change, player } = useComparison(initial, step, m => orderFrames(m).length - 1)
  const frames = orderFrames(mode)
  const { index, done } = player
  const frame = frames[index]
  const lanes = [['data', '数据'], ['dom', 'DOM'], ['screen', '画面']] as const
  const states = ['提交订单', '结算中', '完成']
  return <>
    <Lab title="消失的结算中">
      <Header label="本地模拟 · 不发送订单" replay={{ lab: 'order', mode, step: index }}/>
      <Choices label="完成时机" values={options} current={options[orderModes.indexOf(mode)]}
        select={value => change(orderModes[options.indexOf(value)])}/>
      <div className="cs-line">
        <ShoppingBag size={22}/><strong>4 罐 · ¥48</strong>
        <button className="cs-primary" onClick={() => {
          if (done) player.go(0)
          else if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) player.go(player.last)
          else player.start(1)
        }}>{done && <Check size={16}/>}{frame.screen}{done ? ' · 重来' : ''}</button>
      </div>
      <div className="cs-lanes">
        {lanes.map(([field, label]) => <div key={field}>
          <b>{label}</b>
          {states.map(state => {
            const seen = frames.slice(0, index + 1).some(f => f[field] === state)
            const skipped = !seen && frames[index][field] === '完成'
            return <span key={state} data-on={frame[field] === state} data-seen={seen}>
              {skipped ? '跳过' : state}
            </span>
          })}
        </div>)}
      </div>
      <Player player={player} label="结算进度" moment={frame.label}/>
      <div className="cs-note" role="status"><strong>{frame.label}</strong>{frame.note}</div>
    </Lab>
    <Source title="对照结算的三种写法" line={{
      now: [1, 2, 3], tick: [5, 6, 7, 8], request: [10, 11, 12, 12, 13],
    }[mode][index]}>{children}</Source>
  </>
}

export function Finale() {
  return <Lab title="拆开这个数字" extra="cs-finale"><NumberTree/></Lab>
}
