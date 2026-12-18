import { useEffect, useState } from 'react'
import { PlaybackBar } from '../lab/Playback'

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
  return <PlaybackBar label="回放位置" step={index} last={count - 1} playing={playing} seek={move}
    next="接收下一步" reset="从头回放" start={restart ? '从头播放' : '播放'} count={`${index + 1} / ${count}`}
    toggle={() => {
      if (last || (restart && !playing)) seek(0)
      else if (interrupted) seek(index)
      setPlayKey(last || !playing ? pauseKey : undefined)
    }} />
}
