import { useContext, useEffect, useRef, useState } from 'react'
import { Portrait } from '../js-core/StudioArt'
import { lessonMode } from './lessonMode'

type Strategy = 'microtask' | 'delay' | 'continuous' | 'chunked'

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
    setEvents([])
    setFrames(0)
    setCount(0)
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
      show('阿橘')
      stop()
      setRunning(false)
    }
    const sample = () => {
      if (cancelled) return
      if (target.textContent === '还没填') setFrames(value => value + 1)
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
    show('还没填')
    frame = requestAnimationFrame(sample)
    if (strategy === 'microtask') void Promise.resolve().then(finish)
    else if (strategy === 'delay') timer = window.setTimeout(finish, 1000)
    else if (strategy === 'continuous') { work(256); finish() }
    else timer = window.setTimeout(batch, 0)
  }

  return <section className="lesson-panel" aria-label="浏览器渲染实验">
    <div className="js-caption">
      <div className="js-print">
        <Portrait name="阿橘" />
        <output ref={indicator} aria-label="照片下的名字">待开始</output>
      </div>
      <div className="lesson-controls">
        <button type="button" disabled={running} onClick={() => run('microtask')}>马上填好</button>
        <button type="button" disabled={running} onClick={() => run('delay')}>等一秒再填</button>
      </div>
    </div>
    <details>
      <summary>浏览器到底做了什么？</summary>
      <p>DOM 记录页面里的内容。下面是我们改字的时间，每次改完，屏幕上的画面可能还没更新。</p>
      <div role="status" aria-label="DOM 状态记录">
        {events.length ? <ul>{events.map(event => <li key={event}>{event}</li>)}</ul> : '先给照片填个名字。'}
      </div>
      {events.length > 0 && <div className="lesson-observation">
        <div>绘制前采样读到「还没填」 <strong>{frames} 次</strong></div>
      </div>}
      <p>每次浏览器准备画下一帧，我们就读一下名字。采样次数不等于实际显示的帧数。</p>
      <details>
        <summary>把计算拆开，看看中间的画面</summary>
        <p>如果两次写字之间要计算约 256 毫秒，连续算完和分批算会有什么区别？计算时试试点一下计数。</p>
        <div className="lesson-controls">
          <button type="button" disabled={running} onClick={() => run('continuous')}>连续计算</button>
          <button type="button" disabled={running} onClick={() => run('chunked')}>分批计算</button>
          <button type="button" onClick={() => setCount(value => value + 1)}>点一下计数（{count}）</button>
        </div>
        <p>连续计算占住了主线程。分成多次任务，中间就有机会响应点击和绘制。只写 <code>await Promise.resolve()</code>，后面的代码仍在微任务里继续。</p>
      </details>
    </details>
  </section>
}
