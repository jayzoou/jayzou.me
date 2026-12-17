import { useEffect, useRef, useState } from 'react'
import type { PortfolioMessage } from '../../../shared/ai/contracts'
import type { ChatSession } from './chatSession'
import type { ChatPosition } from './useChatFollow'

type Snapshot = { messages: PortfolioMessage[]; session: ChatSession; position?: ChatPosition }

export function useChatUndo(paused: boolean) {
  const [undo, setUndo] = useState<Snapshot>()
  const undoButton = useRef<HTMLButtonElement>(null)
  const time = useRef(8000)
  useEffect(() => { time.current = 8000 }, [undo])
  useEffect(() => {
    const button = undoButton.current
    if (!button || !undo || paused) return
    let start = 0
    let timer: number | undefined
    const pause = () => {
      if (timer !== undefined) {
        clearTimeout(timer)
        time.current -= performance.now() - start
        timer = undefined
      }
    }
    const sync = () => {
      pause()
      if (document.hidden || button.matches(':focus') ||
        (matchMedia('(hover: hover)').matches && button.matches(':hover'))) return
      start = performance.now()
      timer = window.setTimeout(() => setUndo(undefined), time.current)
    }
    const events = ['mouseenter', 'mouseleave', 'focus', 'blur']
    events.forEach(event => button.addEventListener(event, sync))
    document.addEventListener('visibilitychange', sync)
    sync()
    return () => {
      pause()
      events.forEach(event => button.removeEventListener(event, sync))
      document.removeEventListener('visibilitychange', sync)
    }
  }, [undo, paused])
  return { undo, setUndo, undoButton }
}
