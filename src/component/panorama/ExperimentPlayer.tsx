import { useEffect, useState } from 'react'
import { Pause, Play, RotateCcw, StepBack, StepForward } from 'lucide-react'

export default function ExperimentPlayer({ index, count, seek, pauseKey, interrupted = false, restart = false, delay = 950 }: {
  index: number; count: number; seek: (index: number) => void; pauseKey: string; interrupted?: boolean; restart?: boolean; delay?: number
}) {
  const [playKey, setPlayKey] = useState<string>()
  const playing = !interrupted && playKey === pauseKey
  const last = index === count - 1
  useEffect(() => { if (!playing) setPlayKey(undefined) }, [playing])
  useEffect(() => {
    if (!playing || last) return
    const timer = window.setTimeout(() => {
      if (index + 2 === count) setPlayKey(undefined)
      seek(index + 1)
    }, delay)
    return () => window.clearTimeout(timer)
  }, [playing, index, count, last, delay, seek])
  const move = (target: number) => { setPlayKey(undefined); seek(target) }
  return <>
    <button aria-label="从头回放" onClick={() => move(0)}><RotateCcw size={15}/></button>
    <button aria-label="上一步" disabled={!index} onClick={() => move(index - 1)}><StepBack size={15}/></button>
    <button data-play="" onClick={() => {
      if (last || (restart && !playing)) seek(0)
      else if (interrupted) seek(index)
      setPlayKey(last || !playing ? pauseKey : undefined)
    }}>{playing && !last ? <><Pause size={14}/>暂停</> : <><Play size={14}/>{last ? '重播' : restart ? '从头播放' : '播放'}</>}</button>
    <button aria-label="接收下一步" disabled={last} onClick={() => move(index + 1)}><StepForward size={15}/></button>
    <input aria-label="回放位置" type="range" min={0} max={count - 1} value={index}
      onChange={event => move(Number(event.target.value))}/>
    <small>{index + 1} / {count}</small>
  </>
}
