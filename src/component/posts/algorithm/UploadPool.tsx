import { useState } from 'react'

const durations = [8, 2, 3, 4, 4, 2]
export default function UploadPool() {
  const [limit, setLimit] = useState(3)
  const slots = Array<number>(limit).fill(0)
  const jobs = durations.map((duration, index) => {
    const start = Math.min(...slots)
    const slot = slots.indexOf(start)
    slots[slot] += duration
    return { file: 'ABCDEF'[index], start, end: start + duration, slot }
  })
  const total = Math.max(...slots)
  return <section className="lesson-panel" aria-label="上传时间线" data-knowledge-exclude="">
    <label>同时上传 {limit} 个&emsp;<input type="range" min="1" max="6" value={limit} onChange={e => setLimit(Number(e.target.value))} /></label>
    {jobs.map(({ file, start, end, slot }) => <div key={file}>
      {file}&emsp;窗口 {slot + 1}&emsp;{start}–{end} 秒
      <div style={{ marginLeft: 100 * start / total + '%', width: 100 * (end - start) / total + '%', height: 6, background: 'var(--color-brand)', borderRadius: 4 }} />
    </div>)}
    <p role="status">总计 {total} 秒</p>
  </section>
}
