import { useContext, useEffect, useRef, useState } from 'react'
import { lessonMode } from './lessonMode'

type Strategy = 'microtask' | 'continuous' | 'chunked'

function work(milliseconds: number) {
  const end = performance.now() + milliseconds
  while (performance.now() < end) {
    // Bounded CPU work to make the difference visible in a real browser.
  }
}

export default function EventLoopPaint() {
  const indicator = useRef<HTMLOutputElement>(null)
  const stopRun = useRef<() => void>(undefined)
  const [events, setEvents] = useState<string[]>([])
  const [frames, setFrames] = useState(0)
  const [count, setCount] = useState(0)
  const [running, setRunning] = useState(false)
  const mode = useContext(lessonMode)
  useEffect(() => () => stopRun.current?.(), [])
  useEffect(() => {
    if (mode !== 'read') return
    stopRun.current?.()
    if (indicator.current) indicator.current.textContent = '待开始'
    setRunning(false)
  }, [mode])

  const run = (strategy: Strategy) => {
    const target = indicator.current
    if (!target || running) return
    stopRun.current?.()
    const started = performance.now()
    let cancelled = false
    let timer = 0
    let frame = 0
    let slices = 0

    const show = (text: string) => {
      target.textContent = text
      const elapsed = Math.round(performance.now() - started)
      setEvents(previous => [...previous, `${elapsed} ms · DOM 文本改为「${text}」`])
    }
    const stop = () => {
      cancelled = true
      window.clearTimeout(timer)
      cancelAnimationFrame(frame)
    }
    const finish = () => {
      if (cancelled) return
      show('完成')
      stop()
      setRunning(false)
    }
    const sample = () => {
      if (cancelled) return
      if (target.textContent === '搜索中…') setFrames(value => value + 1)
      frame = requestAnimationFrame(sample)
    }
    const batch = () => {
      if (cancelled) return
      work(16)
      slices += 1
      if (slices < 16) timer = window.setTimeout(batch, 0)
      else finish()
    }

    stopRun.current = stop
    setRunning(true)
    setEvents([])
    setFrames(0)
    setCount(0)
    show('搜索中…')
    frame = requestAnimationFrame(sample)
    if (strategy === 'microtask') queueMicrotask(finish)
    else if (strategy === 'continuous') { work(256); finish() }
    else timer = window.setTimeout(batch, 0)
  }

  return <section className="lesson-panel" aria-label="浏览器渲染实验">
    <div className="lesson-controls">
      <button type="button" disabled={running} onClick={() => run('microtask')}>微任务完成</button>
      <button type="button" disabled={running} onClick={() => run('continuous')}>连续计算</button>
      <button type="button" disabled={running} onClick={() => run('chunked')}>分批计算</button>
      <button type="button" onClick={() => setCount(value => value + 1)}>点一下计数（{count}）</button>
    </div>
    <div className="lesson-observation">
      <div>页面显示 <output ref={indicator}>{'待开始'}</output></div>
      {events.length > 0 && <div>绘制前采样读到「搜索中」 <strong>{frames} 次</strong></div>}
    </div>
    <div role="status" aria-label="DOM 状态记录">
      {events.length > 0 && <ul>{events.map(event => <li key={event}>{event}</li>)}</ul>
      }
    </div>
    <p>试着点计数按钮。连续计算和分批计算都做约 256 ms 的工作，留意何时能响应。帧采样记录绘制前的观察，不能证明屏幕实际显示了多少帧。</p>
  </section>
}
