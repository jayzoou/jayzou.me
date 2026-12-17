import { useState, type ReactNode } from 'react'
import { Lab, Pick } from './Kit'
import { Player, Source } from './Lesson'
import { usePlayer } from './usePlayer'

const sorted = [1,1,2,2,3,4,4]
const shuffled = [1,2,1,2,4,4,3]

function trace(values: number[]) {
  const buffer = [...values]
  const copy: number[] = []
  let write = 0
  let scans = 0
  return values.map((value, read) => {
    if (!copy.some(item => { scans++; return item === value })) copy.push(value)
    const keep = !write || value !== buffer[write-1]
    if (keep) buffer[write++] = value
    if (read === values.length-1) buffer.length = write
    return { cells: [...buffer], write, scans, copy: [...copy], keep }
  })
}

export default function TwoPointers({ children }: { children: ReactNode }) {
  const [messy, mix] = useState(false)
  const values = messy ? shuffled : sorted
  const frames = trace(values)
  const player = usePlayer(frames.length-1)
  const { index, go, done, hint } = player
  const { cells, write, scans, copy, keep } = frames[index]
  const read = index+1
  const duplicate = values[read] === cells[write-1]
  function decide(skip: boolean) {
    if (skip === duplicate) go(read)
    else go(index, '再看看，'+values[read]+(duplicate ? ' 和刚留下的数相同，不用再写。' : ' 和刚留下的数不同，要保留。'))
  }
  return <>
    <Lab title="逐个去重">
      <div className="al-caption">已读 {read} / {values.length}<button className="ax-swap" onClick={() => { mix(!messy); go(0) }}>{messy ? '恢复有序' : '打乱顺序'}</button></div>
      <div className="ax-cells" aria-label="原数组">
        {values.map((_, i) => <div key={i} data-state={i<write ? 'kept' : i<read ? 'out' : i===read ? 'mid' : undefined}>
          {i===read && <small>读 ↓</small>}
          {cells[i] ?? '·'}
          {i===write && !done && <small className="ax-below">↑ 写</small>}
        </div>)}
      </div>
      <div className="ax-status" role="status">
        <strong>已留下 {cells.slice(0,write).join('、')}</strong>
        {hint || (done ? messy ? '还有重复！相同的数字被隔开了。用 Set 才能记住它们。' : '截掉尾部，原数组只剩 '+write+' 项。'
          : '读到 '+ values[read] +'，和刚留下的 '+cells[write-1]+' 比一比。')}
      </div>
      <div className="al-actions ax-decide">
        <button disabled={done} onClick={() => decide(true)}>跳过</button>
        <button disabled={done} onClick={() => decide(false)}>{done ? '写完了' : '写到第 '+(write+1)+' 格'}</button>
      </div>
      <Player player={player}/>
      <div className="al-versus">
        <div role="group" aria-label="改写前">includes · 另存<b>比较 {scans} 次</b><span>{copy.join('、')}</span>原数组 {values.length} 项，未改动</div>
        <div role="group" aria-label="改写后">双指针 · 原地<b>比较 {index} 次</b><span>{cells.slice(0,write).join('、')}</span>额外数组 0 个</div>
      </div>
      {messy && <div className="al-note">Set 按首次出现顺序保留 {[...new Set(values)].join('、')}</div>}
    </Lab>
    <Source line={done ? 7 : !index ? 1 : keep ? 4 : 3}>{children}</Source>
  </>
}

const words = ['level', 'lemon'] as const

export function Inward() {
  const [word, change] = useState<typeof words[number]>('level')
  const [left, set] = useState(0)
  const right = word.length-1-left
  const equal = word[left] === word[right]
  return <Lab title="对撞指针">
    <Pick label="选择单词" options={words} value={word} change={w => {change(w);set(0)}}/>
    <div className="ax-cells">{[...word].map((c,i) => <div key={i} data-state={i<left || i>right ? 'kept' : i===left || i===right ? 'mid' : undefined}>
      {c}{i===left && <small>左 ↓</small>}{i===right && <small className="ax-below">↑ 右</small>}
    </div>)}</div>
    <div role="status">{left === right ? '只剩中间一个字母，是回文。' : word[left]+(equal ? ' = ' : ' ≠ ')+word[right]+(equal ? '，两边各往里一步。' : '，不是回文。')}</div>
    <div className="al-actions"><button disabled={!equal || left===right} onClick={() => set(left+1)}>向中间走</button><button onClick={() => set(0)}>重置</button></div>
  </Lab>
}

export function SumPair() {
  const [answer, set] = useState(0)
  return <Lab title="两数之和">
    <div className="ax-cells">{[1,3,5,8].map(n => <div key={n} data-state={answer===1 && n===1 ? 'out' : n===(answer===1 ? 3 : 1) || n===8 ? 'mid' : undefined}>{n}</div>)}</div>
    <div className="al-actions">{[8,1].map(n => <button key={n} aria-pressed={answer===n} onClick={() => set(n)}>排除 {n}</button>)}</div>
    <div className="ax-status" role="status">{answer===1 ? '3 + 8 = 11。最小的 1 可以放心排除。' : answer===8 ? '8 还能和更大的数配对。试试保留它。' : '1 + 8 = 9，离 11 还差 2。'}</div>
  </Lab>
}
