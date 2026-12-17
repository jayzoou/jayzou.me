import { useState, type ReactNode } from 'react'
import { Lab, Pick } from './Kit'
import { Player, Source } from './Lesson'
import { usePlayer } from './usePlayer'

const prices = [70,90,100,100,150,200,200,220,260]
const shuffled = [200,90,100,100,150,70,200,220,260]
const ranges = {
  '100–200 元': [100,200],
  '恰好 200 元': [200,200],
  '101–140 元': [101,140],
  '270–300 元': [270,300],
} as const
const modes = ['找区间','找第一个','找任意一个'] as const
type Mode = typeof modes[number]
type Range = keyof typeof ranges
type Frame = {left:number; right:number; mid:number; candidate:number; upper:boolean; match:boolean; hit:boolean}

function search(values: number[], mode: Mode, range: Range) {
  const [min,max] = ranges[range]
  const frames: Frame[] = []
  function bound(upper: boolean) {
    let left = 0
    let right = values.length-1
    let candidate = values.length
    while (left<=right) {
      const mid = Math.floor((left+right)/2)
      const match = upper ? values[mid]>max : values[mid]>=min
      const hit = mode === '找任意一个' && values[mid]===min
      frames.push({left,right,mid,candidate,upper,match,hit})
      if (hit) return mid
      if (match) {
        candidate = mid
        right = mid-1
      } else left = mid+1
    }
    return mode === '找任意一个' ? values.length : candidate
  }
  const start = bound(false)
  const end = mode === '找区间' ? bound(true) : Math.min(values.length,start+1)
  return {frames,start,end}
}

function position(i: number) {
  return i<prices.length ? '第 '+(i+1)+' 件' : '列表末尾之后'
}

export function PriceBoundaries({ children }: { children: ReactNode }) {
  const [range, select] = useState<Range>('100–200 元')
  const [mode, change] = useState<Mode>('找区间')
  const [messy, mix] = useState(false)
  const values = messy ? shuffled : prices
  const [min,max] = ranges[range]
  const { frames,start,end } = search(values,mode,range)
  const player = usePlayer(frames.length)
  const { index,done,go,hint } = player
  const { left,right,mid,upper,candidate,match,hit } = frames[Math.min(frames.length-1,index)]
  const price = values[mid]
  const previous = frames[index-1]
  const lastMove = previous && (previous.match
    ? values[previous.mid]+' 元'+(mode === '找任意一个' ? '偏高，改查左边。' : ' 符合，先记下，再往左找。')
    : values[previous.mid]+' 元不够，排除它和左边。')
  const interval = mode === '找区间'
  const any = mode === '找任意一个'
  const goal = any ? '= '+min : upper ? '> '+max : '≥ '+min
  const actual = values.slice(start,end)
  const exact = values.filter(p => p>=min && p<=max)
  const first = values.findIndex(p => any ? p===min : p>=min)
  const visits = interval || first===-1 ? prices.length : first+1
  const correct = interval ? values.every((p,i) => (p>=min && p<=max) === (i>=start && i<end)) :
    any ? actual[0]===min || first===-1 && !actual.length : start===(first===-1 ? prices.length : first)
  function decide(takeLeft: boolean) {
    if (match === takeLeft) go(index+1)
    else go(index, price+' 元'+(match ? any ? '偏高，去左边。' : '符合条件，先记住它，再查左边。' : '太小了，排除中点和左边。'))
  }
  return <>
    <Lab title="逐步寻找价格边界">
      <Pick label="查找目标" options={modes} value={mode} change={v => { change(v);go(0) }}/>
      <div className="al-caption ax-goal">
        {done ? (interval ? range : mode+' '+goal+' 元') : (interval ? upper ? '② 找终点' : '① 找起点' : mode)+'　'+goal+' 元'}
        <button className="ax-swap" onClick={() => {mix(!messy);go(0)}}>{messy ? '恢复有序' : '打乱价格'}</button>
      </div>
      <div className="ax-cells ax-price">
        {values.map((p,i) => {
          const inside = i>=start && i<end
          const wrong = done && messy && interval && inside!==(p>=min && p<=max)
          return <div key={i} data-state={done ? wrong ? 'warn' : inside ? 'kept' : 'out'
            : mid===i ? 'mid' : i===candidate && !any ? 'kept' : i<left || i>right ? 'out' : undefined}>
            {p}
            {!done && i===mid && <small>中 ↓</small>}
            {!done && i===candidate && !any && !(upper && i===start) && <small className="ax-below">↑ 记</small>}
            {interval && (upper || done) && i===start && <small className="ax-below">↑ 起</small>}
            {done && interval && i===end && <small>止 ↓</small>}
          </div>
        })}
      </div>
      <div role="status" className="ax-status">
        {done ? <>
          <strong>{!correct ? '结果不对，乱序时不能排除半边。' : interval ? '区间内 '+actual.length+' 件。' : actual.length ? position(start)+'，'+actual[0]+' 元。' : '没有符合条件的商品。'}</strong>
          {interval ? '起点是'+position(start)+'，终点是'+position(end)+'。' : '目标价 '+goal+' 元'}
        </> : <>
          <strong>中点是第 {mid+1} 件，{price} 元。</strong>
          {hint || (messy ? '价格乱了。按原规则走，看看会漏掉谁。' : hit ? '价格相同，找任意一件就可以停。' :
            upper && !previous?.upper ? '左边界已找到。起点是'+position(start)+'。' :
              lastMove || (any ? '要找 '+min+' 元，往哪边走？' : '符合条件先记下，再去左边试试。'))}
        </>}
      </div>
      <div className="al-actions ax-decide">
        {hit && !done ? <button onClick={() => go(index+1)}>找到，停下</button> : <>
          <button disabled={done} onClick={() => decide(true)}>{any ? '查左边' : '记中点，查左边'}</button>
          <button disabled={done} onClick={() => decide(false)}>舍中点，查右边</button>
        </>}
      </div>
      <Player player={player}/>
      <div className="al-versus">
        <div>逐条筛选<b>检查 {visits} 件</b>{interval ? '找到 '+exact.length+' 件' : first===-1 ? '没找到' : position(first)}</div>
        <div>二分查找<b>检查 {index} 次中点</b>{done ? actual.length+' 件' : '还剩 '+(right-left+1)+' 件待查'}</div>
      </div>
      <Pick label="选择价格区间" options={Object.keys(ranges) as Range[]} value={range} change={r => {select(r);go(0)}}/>
      {!interval && <div className="al-note">用所选区间的最低价 {min} 元作为目标。</div>}
      {messy && interval && <div className="al-note">逐条找到 {exact.join('、') || '空集'}。{done && (correct ? '这次碰巧正确，试试 100–200 元。' : '橙色格是漏选或错选。')}</div>}
    </Lab>
    <Source line={done ? interval ? 16 : 12 : hit ? 6 : match ? 8 : 10}>{children}</Source>
  </>
}

export function Late() {
  const [answer, set] = useState('')
  return <Lab title="签到记录">
    <div className="al-actions">{['时间大于或等于 9:00','时间严格晚于 9:00'].map((v,i) => <button key={v} onClick={() => set(i ? '第一条迟到记录是 9:02。' : '9:00 整还算准时，再试一次。')}>{v}</button>)}</div>
    <div className="ax-status" role="status">{answer || '8:58　9:00　9:00　9:02　9:05'}</div>
  </Lab>
}

export function GuessNumber() {
  const [min, setMin] = useState(1)
  const [max, setMax] = useState(15)
  const [result, setResult] = useState('试着用四次以内猜中。')
  const [count, setCount] = useState(0)
  const [won, setWon] = useState(false)
  const target = 11
  function guess(value: number) {
    setCount(count + 1)
    if (value === target) {
      setWon(true)
      setResult(`猜对了，是 ${value}。`)
    } else if (value < target) {
      setMin(value + 1)
      setResult(`${value} 小了，${value} 和它左边的数都可以排除。`)
    } else {
      setMax(value - 1)
      setResult(`${value} 大了，${value} 和它右边的数都可以排除。`)
    }
  }
  return <Lab title="猜数字">
    <p>从 1 到 15 里猜一个整数。先猜 1 和先猜 8，哪种更快？</p>
    <div className="al-actions">
      {Array.from({ length: 15 }, (_, i) => i + 1).map(value =>
        <button key={value} disabled={won || value < min || value > max} onClick={() => guess(value)}>{value}</button>)}
      <button onClick={() => {
        setMin(1)
        setMax(15)
        setCount(0)
        setWon(false)
        setResult('还是同一个数，换个猜法试试。')
      }}>再猜一次</button>
    </div>
    <p role="status">已猜 {count} 次。{result}</p>
  </Lab>
}
