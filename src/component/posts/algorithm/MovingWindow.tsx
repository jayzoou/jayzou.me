import { useRef, useState, type ReactNode } from 'react'
import { Lab, Pick, Slider } from './Kit'
import { Player, Source } from './Lesson'
import { usePlayer } from './usePlayer'

const sales = [3,5,2,8,4,6,1]
const kinds = ['复用结果','从头计算','最高一天'] as const

export default function MovingWindow({ children }: { children: ReactNode }) {
  const [width, resize] = useState(3)
  const [kind, change] = useState<typeof kinds[number]>(kinds[0])
  const player = usePlayer(sales.length-width)
  const grip = useRef(0)
  const left = player.index
  const right = left+width-1
  const current = sales.slice(left,right+1)
  const sums = [sales.slice(0,width).reduce((a,b) => a+b)]
  for (let i=1; i<=left; i++) sums.push(sums[i-1]-sales[i-1]+sales[i+width-1])
  const best = Math.max(...sums)
  const start = sums.indexOf(best)+1
  const max = kind === kinds[2]
  const top = Math.max(...current)
  const expired = left && sales[left-1]>top
  const reuse = kind === kinds[0] && left>0
  return <>
    <Lab title="销售额滑动窗口">
      <Pick label="计算方式" options={kinds} value={kind} change={value => { change(value); player.go(left) }}/>
      <div className="ax-sales" role="group" aria-label="拖动蓝框选择连续的日子"
        onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0) return
          const el = event.currentTarget
          const box = el.getBoundingClientRect()
          const day = (event.clientX-box.left)/box.width*sales.length
          grip.current = day >= left && day < left+width ? day-left : width/2
          el.setPointerCapture(event.pointerId)
          player.go(Math.round(day-grip.current))
        }}
        onPointerMove={event => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
          const box = event.currentTarget.getBoundingClientRect()
          const day = (event.clientX-box.left)/box.width*sales.length
          const next = Math.round(day-grip.current)
          if (next !== left) player.go(next)
        }}>
        <div className="ax-frame" style={{width: width/sales.length*100+'%', left: left/sales.length*100+'%'}}/>
        {sales.map((n,i) => <div key={i} data-state={i===left-1 ? 'left' : i<left || i>right ? 'out' : (max ? n===top : reuse && i===right) ? 'new' : 'in'}>
          {n}<i style={{height:n*9+'px'}}/><small>第{i+1}天</small>
        </div>)}
      </div>
      <div className="ax-status" role="status">
        {max ? <><strong>最高 {top} 万元</strong>{expired ? sales[left-1]+' 离开了，得从剩下的数里找新最高。' : '最高的那天离开后，只记一个最大值够吗？'}</>
          : <><strong>{reuse ? sums[left-1]+' − '+sales[left-1]+' + '+sales[right] : current.join(' + ')} = {sums[left]} 万元</strong>
            {reuse ? '减去 '+sales[left-1]+'，加上 '+sales[right]+'。中间 '+(width-1)+' 天沿用。' : left ? '把这 '+width+' 天加起来，做 '+(width-1)+' 次加法。' : '拖动蓝框，或者点「右移一天」。'}</>}
      </div>
      <Player player={player} next="右移一天"/>
      <Slider label="窗口起点" value={left+1} max={player.last+1} change={n => player.go(n-1)}/>
      <Slider label="连续天数" value={width} min={2} max={5} change={n => {resize(n);player.go(Math.min(left,sales.length-n))}}/>
      {!max && <>
        <div className="al-versus">
          <div>从头计算<b>累计 {(width-1)*(left+1)} 次加法</b></div>
          <div>复用结果<b>累计 {width-1+2*left} 次加减</b></div>
        </div>
        <div className="al-note">目前最佳 · 第 {start}–{start+width-1} 天 · {best} 万元</div>
      </>}
    </Lab>
    <Source line={max ? undefined : reuse ? 7 : 4}>{children}</Source>
  </>
}

const text = 'abcbd'
function makeFrames() {
  const seen = new Set<string>()
  const frames = []
  let left = 0
  let best = 0
  for (let right=0; right<text.length; right++) {
    const letter = text[right]
    while (seen.has(letter)) {
      frames.push({left,right,best, conflict:true, message: letter+' 重复了，先移走左端的 '+text[left]+'。'})
      seen.delete(text[left++])
    }
    seen.add(letter)
    best = Math.max(best,seen.size)
    frames.push({left,right,best, conflict:false, message: '留下 '+text.slice(left,right+1)+'，最长 '+best+' 个字母。'})
  }
  return frames
}
const frames = makeFrames()

export function Substring({ children }: { children: ReactNode }) {
  const player = usePlayer(frames.length-1)
  const { left,right,message,conflict } = frames[player.index]
  return <>
    <Lab title="最长无重复子串">
      <div className="ax-cells">{[...text].map((c,i) => <div key={i} data-state={i<left || i>right ? 'out' : conflict && c===text[right] ? 'warn' : 'kept'}>
        {c}{i===left && <small>左 ↓</small>}{i===right && <small className="ax-below">↑ 右</small>}
      </div>)}</div>
      <div role="status" className="ax-status">{message}</div>
      <Player player={player} next={conflict ? '收左边' : '扩右边'}/>
    </Lab>
    <Source line={conflict ? 5 : 7}>{children}</Source>
  </>
}
