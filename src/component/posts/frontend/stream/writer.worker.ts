import { answer } from './answer'

self.onmessage = ({ data }: MessageEvent<number>) => {
  const text = answer(data)
  let n = 0
  const parts = 96
  const timer = setInterval(() => {
    const start = Math.floor(n * text.length / parts)
    n++
    const end = Math.floor(n * text.length / parts)
    self.postMessage({
      delta: text.slice(start, end), sent: performance.timeOrigin + performance.now(), done: n === parts,
    })
    if (n === parts) clearInterval(timer)
  }, 8)
}
