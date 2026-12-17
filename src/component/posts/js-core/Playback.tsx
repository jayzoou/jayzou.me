import { useContext, useEffect, useState } from 'react'
import { lessonMode } from '../event-loop/lessonMode'

export function Playback({ step, seek, last, label }: {
  step: number; seek: (i: number) => void; last: number; label: string
}) {
  const mode = useContext(lessonMode)
  const [playing, play] = useState(false)
  useEffect(() => {
    if (mode === 'read' || !playing || step >= last) return
    const timer = window.setTimeout(() => {
      seek(step + 1)
      if (step + 1 >= last) play(false)
    }, 1150)
    return () => clearTimeout(timer)
  }, [step, last, playing, seek, mode])
  function jump(index: number) {
    play(false)
    seek(index)
  }
  return <div className="js-player">
    <button onClick={() => { if (step === last) seek(0); play(!playing) }}>{step === last ? '重播' : playing ? '暂停' : '播放'}</button>
    <button aria-label="上一步" disabled={!step} onClick={() => jump(step - 1)}>‹</button>
    <input type="range" aria-label={label} value={step} min={0} max={last} onChange={e => jump(e.target.valueAsNumber)} />
    <button aria-label="下一步" disabled={step === last} onClick={() => jump(step + 1)}>›</button>
  </div>
}
