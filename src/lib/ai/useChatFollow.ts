import { useEffect, useRef, useState, type RefObject } from 'react'
import type { PortfolioMessage } from '../../../shared/ai/contracts'

export function useChatFollow(
  log: RefObject<HTMLDivElement | null>,
  displayed: PortfolioMessage[],
  retrySnapshot: PortfolioMessage[] | undefined,
  status: string,
  preferredSources: RefObject<string | undefined>,
) {
  const [showLatest, setShowLatest] = useState(false)
  const follow = useRef(true)

  useEffect(() => {
    const element = log.current
    if (!element || !follow.current) return
    const turn = preferredSources.current ? element.querySelector(`[data-chat-turn="${CSS.escape(preferredSources.current)}"]`) : null
    const sourceList = turn?.querySelector('.ai-article-list')
    if (sourceList && !retrySnapshot) {
      preferredSources.current = undefined
      element.scrollTop += sourceList.getBoundingClientRect().top - element.getBoundingClientRect().top - 12
      if (element.scrollHeight - element.scrollTop - element.clientHeight >= 80) {
        follow.current = false
        setShowLatest(true)
      }
      return
    }
    element.scrollTop = element.scrollHeight
  }, [displayed, retrySnapshot, status, log, preferredSources])

  const resumeFollow = () => { follow.current = true; setShowLatest(false) }
  const scrollToLatest = () => {
    resumeFollow()
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }
  const onScroll = () => {
    const element = log.current
    if (!element) return
    follow.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80
    setShowLatest(!follow.current)
  }

  return { showLatest, scrollToLatest, resumeFollow, onScroll }
}