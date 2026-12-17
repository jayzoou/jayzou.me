import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react'
import type { ChatTrace } from './chatTrace'

type ReplyPhase = 'idle' | 'thinking' | 'replying' | 'complete'
export type GuideActivity = ReplyPhase | 'focused' | 'typing'
export const SetGuideActivity = createContext<(activity: GuideActivity) => void>(() => {})

export function useGuideActivity(trace: ChatTrace, focused: boolean, hasDraft: boolean) {
  const publish = useContext(SetGuideActivity)
  // Subscribe to phase changes only. A text delta must not replay the animation.
  const phase = useSyncExternalStore(trace.subscribe, (): ReplyPhase => {
    const turn = trace.snapshot()
    if (!turn || turn.outcome) return turn?.outcome === 'complete' ? 'complete' : 'idle'
    return turn.first !== undefined || turn.tools ? 'replying' : 'thinking'
  }, () => 'idle' as const)
  const [reply, setReply] = useState<ReplyPhase>('idle')
  useEffect(() => {
    if (phase === 'idle' || phase === 'thinking') setReply('idle')
    if (phase === 'idle') return
    if (phase === 'complete') setReply('complete')
    // Skip fleeting phases on a direct response, and smile just once on success.
    const timer = window.setTimeout(() => setReply(phase === 'complete' ? 'idle' : phase),
      phase === 'thinking' ? 300 : phase === 'replying' ? 100 : 260)
    return () => clearTimeout(timer)
  }, [phase])
  const activity = reply !== 'idle' ? reply : focused ? (hasDraft ? 'typing' : 'focused') : 'idle'
  useEffect(() => publish(activity), [activity, publish])
  useEffect(() => () => publish('idle'), [publish])
}
