import { useEffect, useState, type RefObject } from 'react'
import type { PortfolioMessage } from '../../../shared/ai/contracts'
import type { ChatSession } from './chatSession'

export function useChatUndo(textarea: RefObject<HTMLTextAreaElement | null>) {
  const [undo, setUndo] = useState<{ messages: PortfolioMessage[]; session: ChatSession }>()
  useEffect(() => {
    if (!undo) return
    const timer = window.setTimeout(() => {
      if (document.activeElement?.classList.contains('chat-undo-button')) textarea.current?.focus()
      setUndo(undefined)
    }, 8000)
    return () => clearTimeout(timer)
  }, [undo, textarea])
  return { undo, setUndo }
}