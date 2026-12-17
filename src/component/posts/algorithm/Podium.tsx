import { useState, type ReactNode } from 'react'
import { Lab, Pick, Slider } from './Kit'
import { Player, Source } from './Lesson'
import { usePlayer } from './usePlayer'
import { heapTrace, type HeapFrame } from './topK'
import './keep.css'

const original = [80, 90, 85, 70, 95, 88]
const reordered = [95, 85, 80, 70, 90, 88]

function Tree({ heap, k, focus, choose }: {
  heap: HeapFrame['heap']; k: number; focus?: number; choose?: (index: number) => void
}) {
  const points = k === 1 ? [[50,50]] : k <= 3 ? [[50,22],[24,78],[76,78]]
    : [[57,17],[31,50],[83,50],[16,83],[46,83]]
  return <div className="ak-tree" role="group" aria-label="小顶堆">
    <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
      {points.slice(1,k).map(([x,y],i) => {
        const [px,py] = points[Math.floor(i/2)]
        return <line key={i} x1={px} y1={py} x2={x} y2={y} vectorEffect="non-scaling-stroke"
          strokeWidth="2" stroke={heap[i+1] ? '#80aac6' : '#52616c'}/>
      })}
    </svg>
    {points.slice(0,k).map(([x,y],i) => {
      const item = heap[i]
      const style = {left:x+'%',top:y+'%'}
      return choose
        ? <button key={item.id} style={style} data-current={i === focus} data-root={!i && focus === undefined}
            disabled={i === focus || focus === undefined} onClick={() => choose(i)}>{item.score}</button>
        : <span key={item?.id ?? 'empty'+i} style={style} data-root={!i && !!item}
            data-empty={!item}>{item?.score ?? '·'}</span>
    })}
  </div>
}

function explain(frame?: HeapFrame) {
  if (!frame) return '还有空位，先把分数放进来。'
  const { score, action, cutoff, swaps } = frame
  if (action === '跳过') return score+' 没超过 '+cutoff+'，跳过。'
  if (action === '替换') return score+' 换掉 '+cutoff+(swaps.length ? '，再下沉 '+swaps.length+' 层。' : '，留在堆顶。')
  if (swaps.length) return score+(swaps.at(-1)?.to === 0 ? ' 上浮到堆顶。' : ' 上浮 '+swaps.length+' 层。')
  return score+' 已放入，继续看下一份。'
}

function codeLine(frame?: HeapFrame) {
  if (!frame) return 11
  if (frame.action === '跳过') return 23
  if (frame.action === '替换') return frame.swaps.length ? 33 : 24
  return frame.swaps.length ? 17 : 12
}

export default function Podium({ children, intro }: { children: ReactNode; intro: string }) {
  const [scores, setScores] = useState(original)
  const [k, resize] = useState(3)
  const player = usePlayer(scores.length, 3)
  const { index, done, hint, go } = player
  const frames = heapTrace(scores, k)
  const frame = frames[index-1]
  const heap = frame?.heap ?? []
  const score = scores[index]
  const full = heap.length === k
  const threshold = full ? '堆顶 '+heap[0].score : '还差 '+(k-heap.length)+' 份'
  const ranked = heap.map(item => item.score).sort((a,b) => b-a)

  function decide(keep: boolean) {
    if (keep === (frames[index].action !== '跳过')) go(index+1)
    else go(index, !full ? '还有空位，先留下。' :
      score > heap[0].score ? score+' 更高，可以替换堆顶。' : '要超过 '+heap[0].score+' 才能进前 '+k+' 名。')
  }
  return <>
    <Lab title="保留前 K 名">
      <div className="ak-scores" role="group" aria-label="点分数回到这一份">
        {scores.map((value,i) => <button key={i} aria-label={'第 '+(i+1)+' 份 '+value+' 分'}
          aria-pressed={i === index} data-state={i >= index ? 'next' : heap.some(item => item.id === i) ? 'in' : 'out'}
          onClick={() => go(i)}>{value}</button>)}
      </div>
      <Tree heap={heap} k={k}/>
      <div className="ax-status ak-status" role="status">
        <strong>{done ? '前 '+k+' 名选好了' : '下一份 '+score+' 分'} · {threshold}</strong>
        {hint || (done ? '从高到低　'+ranked.join('、') : index === k && !frame.swaps.length ? '只留前 '+k+' 名，这份要留下吗？' : explain(frame))}
      </div>
      <div className="al-actions ax-decide">
        <button disabled={done} onClick={() => decide(true)}>留下</button>
        <button disabled={done} onClick={() => decide(false)}>跳过</button>
      </div>
      <Player player={player}/>
      <Slider label="保留人数 K" value={k} min={1} max={5} change={value => { resize(value); go(index) }}/>
      <div className="ak-tally">
        <span>堆数组 <b>{heap.map(item => item.score).join('、') || '空'}</b></span>
        <button onClick={() => { setScores(scores === original ? reordered : original); go(0) }}>换个顺序</button>
      </div>
    </Lab>
    <Source intro={intro} line={codeLine(frame)}>{children}</Source>
  </>
}

const practice = {
  '下沉': heapTrace(original, 3)[4],
  '上浮': heapTrace(reordered, 3)[2],
  '连换两层': heapTrace([70,80,90,85,88,95], 5)[5],
}
type Task = keyof typeof practice

export function SiftPractice() {
  const [task, select] = useState<Task>('下沉')
  const [step, advance] = useState(0)
  const [hint, explain] = useState('')
  const { heap, swaps, score } = practice[task]
  const swap = swaps[step]
  function choose(index: number) {
    if (index !== swap.to) {
      if (task === '上浮') explain('沿连线往上，先找父节点。')
      else if (Math.floor((index-1)/2) !== swap.from) explain('每次只能沿连线走一层。')
      else explain('换完后，另一个孩子 '+swap.before[swap.to].score+' 会比它小。')
      return
    }
    advance(step+1)
    explain('')
  }
  return <Lab title="亲手调整堆">
    <Pick label="调整方向" options={Object.keys(practice) as Task[]} value={task} change={value => {
      select(value); advance(0); explain('')
    }}/>
    <Tree k={heap.length} heap={swap?.before ?? heap} focus={swap?.from} choose={choose}/>
    <div role="status" className="ax-status ak-status">
      <strong>{swap ? score+' 该和谁交换？' : '调整好了，堆顶 '+heap[0].score}</strong>
      {hint || (swap ? '点一个数字，沿连线交换。' : '每个父节点都不大于自己的孩子。')}
    </div>
    <div className="al-actions"><button onClick={() => { advance(0); explain('') }}>重新摆放</button></div>
  </Lab>
}
