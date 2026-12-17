import { useCallback, useEffect, useRef, useState } from 'react'
import { validateUIMessages } from 'ai'
import type { PortfolioMessage } from '../../../shared/ai/contracts'
import { loadChatSession, saveChatSession, type ChatSession } from './chatSession'
import { messageSchemas } from './client'

export function useChatSession(options: {
  session: ChatSession
  displayed: PortfolioMessage[]
  onRestore: (messages: PortfolioMessage[]) => void
  onSession: (session: ChatSession) => void
  onSave: (session: ChatSession, messages: PortfolioMessage[]) => void
  onStop: () => void
}) {
  const { session, displayed, onRestore, onSession, onSave, onStop } = options
  const [ready, setReady] = useState(false)
  const latest = useRef({ session, displayed, ready })
  useEffect(() => { latest.current = { session, displayed, ready } }, [session, displayed, ready])

  const flush = useCallback(() => {
    if (latest.current.ready) saveChatSession(latest.current.session, latest.current.displayed)
  }, [])

  useEffect(() => {
    let cancelled = false
    const interruptOnPageHide = () => { flush(); onStop() }
    window.addEventListener('pagehide', interruptOnPageHide)
    void (async () => {
      const stored = loadChatSession()
      let restored: PortfolioMessage[] = []
      try {
        restored = await validateUIMessages<PortfolioMessage>({ messages: stored.messages, ...messageSchemas })
      } catch {
        // A tool card from an older contract must not erase the questions or text replies.
        const textOnly = stored.messages.flatMap(message => {
          if (!message || typeof message !== 'object' || !('parts' in message) || !Array.isArray(message.parts)) return []
          return [{ ...message, parts: message.parts.filter((part: unknown) =>
            part && typeof part === 'object' && 'type' in part && part.type === 'text') }]
        })
        try { restored = await validateUIMessages<PortfolioMessage>({ messages: textOnly, ...messageSchemas }) } catch { /* Preserve the draft even if history is damaged. */ }
      }
      if (cancelled) return
      onRestore(restored)
      onSession(stored.session)
      setReady(true)
    })()
    return () => {
      cancelled = true
      window.removeEventListener('pagehide', interruptOnPageHide)
      flush()
      onStop()
    }
  }, [onRestore, onSession, onStop, flush])

  // Streaming updates arrive every ~40ms; debounce storage writes and flush on page hide instead.
  useEffect(() => {
    if (!ready) return
    const timer = window.setTimeout(() => onSave(session, displayed), 400)
    return () => clearTimeout(timer)
  }, [displayed, ready, session, onSave])

  return { ready, flush }
}
