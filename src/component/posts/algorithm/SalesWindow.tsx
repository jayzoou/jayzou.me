import { useState, type PointerEvent, type ReactNode } from 'react'
import { Lab, Pick, Slider } from './Kit'
import { Player, Source } from './Lesson'
import { usePlayer } from './usePlayer'
import { windowTrace } from './monotone'
import Candidates from './Candidates'

const sales = [3, 5, 2, 8, 4, 6, 1]
const widths = ['2 天', '3 天', '4 天', '5 天'] as const

export default function SalesWindow({ children, intro }: { children: ReactNode; intro: string }) {
  const [size, resize] = useState<typeof widths[number]>('3 天')
  const width = parseInt(size, 10)
  const player = usePlayer(sales.length - 1, 2)
  const { index, go } = player
  const left = Math.max(0, index - width + 1)
  const frames = windowTrace(sales, width)
  const { changes, queue, max } = frames[index]
  const expired = changes[0].action === '过期'
  const removed = changes.filter(c => c.action === '淘汰').map(c => sales[c.day])
  const reasons = [
    expired && sales[changes[0].day]+' 已过期',
    removed.length > 0 && sales[index]+' 从队尾淘汰 '+removed.join('、'),
  ].filter(Boolean)

  function drag(e: PointerEvent<HTMLDivElement>) {
    const { left, width } = e.currentTarget.getBoundingClientRect()
    go(Math.floor((e.clientX-left)/width*sales.length))
  }
  return <>
    <Lab title="最高销售额">
      <div className="ak-sales" role="group" aria-label="点按或拖动查看每天的销售额"
        onPointerDown={e => {
          if (e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag(e)
        }}
        onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) drag(e) }}>
        <div className="ak-window" style={{ left:left*100/sales.length+'%', width:(index-left+1)*100/sales.length+'%' }}/>
        {sales.map((value, day) =>
          <button key={day} aria-label={'第 '+(day+1)+' 天 '+value+' 万元'} aria-pressed={day === index}
            onClick={() => go(day)} data-state={day === queue[0] ? 'best' : expired && day === left-1 ? 'expired'
              : day < left || day > index ? 'out' : 'in'}>
            <b>{value}</b><span style={{height:value*8+'%'}}/><small>第{day+1}天</small>
          </button>)}
      </div>
      <Candidates values={sales} days={queue}/>
      <div className="ax-status ak-status" role="status">
        <strong>最近 {size} · {max === undefined ? '还差 '+(width-index-1)+' 天' : '最高 '+max+' 万元'}</strong>
        {index === 2 && width === 3 ? '往右拖，看最高额怎么变。' :
          reasons.join('，') || (queue.length === 1 ? '先记下今天的销售额。' : sales[index]+' 留在队尾，等前面的数过期。')}
      </div>
      <Player player={player} next="读下一天"/>
      <Slider label="读到第几天" min={1} max={sales.length} value={index+1} change={value => go(value-1)}/>
      <Pick label="窗口大小" options={widths} value={size} change={value => { resize(value); go(index) }}/>
      <div className="ak-tally"><span>每个窗口的最高额（万）</span>
        <b>{frames.slice(width-1).map((f,i) => i+width-1 <= index ? f.max : '·').join('　')}</b>
      </div>
    </Lab>
    <Source intro={intro} line={expired ? 8 : removed.length ? 11 : max === undefined ? 13 : 14}>{children}</Source>
  </>
}

const cases = {
  '第 4 天': sales.slice(0,4),
  '第 7 天': sales,
  '并列最高': [5, 2, 5],
}
type Case = keyof typeof cases

export function QueuePractice() {
  const [sample, select] = useState<Case>('第 4 天')
  const [step, advance] = useState(0)
  const [hint, explain] = useState('')
  const values = cases[sample]
  const { changes, queue } = windowTrace(values, 3)[values.length-1]
  const current = changes[step]
  const value = values[values.length-1]
  const previous = current && values[current.day]
  const reason = !current ? '队首就是答案，最高 '+values[queue[0]]+' 万元。'
    : current.action === '过期' ? '队首的 '+previous+' 已经在三天之外了。'
      : current.action === '入队' ? '剩下的都要留，可以加入今天了。'
        : previous === value ? '同为 '+value+'，今天的更晚过期。'
          : '队尾的 '+previous+' 更小，也更早过期。'

  function choose(action: typeof current.action) {
    if (action !== current.action) return explain(reason)
    advance(step+1)
    explain('')
  }
  return <Lab title="从哪头删">
    <Pick label="试一组数据" options={Object.keys(cases) as Case[]} value={sample}
      change={value => { select(value); advance(0); explain('') }}/>
    <Candidates values={values} days={current?.before ?? queue}/>
    <div className="ax-status ak-status" role="status">
      <strong>第 {values.length} 天卖了 {value} 万 · 看最近三天</strong>
      {hint || (!current ? reason : !step ? '第一步该做什么？' :
        '已移除 '+values[changes[step-1].day]+'，接下来呢？')}
    </div>
    <div className="al-actions ax-decide">
      {current ? <>
        <button onClick={() => choose('过期')}>删队首</button>
        <button onClick={() => choose('淘汰')}>删队尾</button>
        <button onClick={() => choose('入队')}>加入队尾</button>
      </> : <button onClick={() => advance(0)}>再试一次</button>}
    </div>
  </Lab>
}
