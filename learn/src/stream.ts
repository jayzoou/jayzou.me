import { defaults } from '../../shared/ai/streamState'
import { playback } from '../../shared/ai/streamLab'

// 对齐示例实际绘制的三帧及完成事件，跳过解码、缓冲和解析步骤。
const events = playback(defaults).moments.flatMap((m, i) => m.done || m.cursor === 'paint' ? [i] : [])

export function streamAt(event: number, broken: boolean) {
  return playback({ ...defaults, tick: events[event] ?? 0, end: broken ? 'broken' : 'pending' })
}
