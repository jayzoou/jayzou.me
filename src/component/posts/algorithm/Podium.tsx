import { useState } from 'react'

const original = [80, 90, 85, 70, 95, 88]
const reordered = [90, 85, 80, 70, 95, 88]

export default function Podium() {
  const [scores, setScores] = useState(original)
  const [heap, setHeap] = useState<number[]>([])
  const [index, setIndex] = useState(0)
  const [hint, setHint] = useState('')
  const score = scores[index]
  function restart(sequence: number[]) {
    setScores(sequence)
    setIndex(0)
    setHeap([])
    setHint('')
  }

  function take(keep: boolean) {
    if (keep !== (heap.length < 3 || score > heap[0])) {
      setHint(heap.length < 3 ? '还没凑齐三份。' : `比较一下 ${score} 和最低分 ${heap[0]}。`)
      return
    }
    const next = [...heap]
    let message = `跳过 ${score}，最低分仍是 ${heap[0]}。`
    if (keep && next.length < 3) {
      next.push(score)
      message = `在末尾写下 ${score}。`
      if (score < next[0]) {
        next[next.length - 1] = next[0]
        next[0] = score
        message += `${score} 上浮到堆顶。`
      }
    } else if (keep) {
      const child = next[1] < next[2] ? 1 : 2
      message = `用 ${score} 换掉 ${next[0]}。`
      next[0] = score
      if (score > next[child]) {
        message += `与 ${next[child]} 交换，${score} 下沉。`
        next[0] = next[child]
        next[child] = score
      }
    }
    setHeap(next)
    setIndex(index + 1)
    setHint(message)
  }
  return <section className="lesson-panel" aria-label="保留前三名" data-knowledge-exclude="">
    <p>念分顺序&emsp;{scores.join('、')}</p>
    <div role="status">
      <p>{score === undefined ? '成绩已念完' : `下一份 ${score} 分`}。{hint}</p>
      <div style={{ textAlign: 'center', marginBlock: '1rem' }}>
        <strong>堆顶 {heap[0] ?? '—'}</strong>
        <div aria-hidden="true">↙&emsp;&emsp;&emsp;↘</div>
        <span>{heap[1] ?? '—'}</span>&emsp;&emsp;&emsp;&emsp;<span>{heap[2] ?? '—'}</span>
      </div>
    </div>
    <div className="lesson-controls">
      <button disabled={score === undefined} onClick={() => take(true)}>留下</button>
      <button disabled={score === undefined} onClick={() => take(false)}>跳过</button>
      <button onClick={() => restart(scores)}>重来</button>
      <button onClick={() => restart(scores === original ? reordered : original)}>换个顺序</button>
    </div>
  </section>
}
