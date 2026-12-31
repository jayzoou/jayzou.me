import { useEffect, useState } from 'react'
import { isPrivateChat } from './ai/chatPrivacy'
import type { Heading } from '../component/articleHeadingsContext'

type Bookmark = { id: string; heading: string; block?: string }

export function useArticleBookmark(path: string, headings: Heading[]) {
  const key = 'jay-reading:' + path
  const [saved, setSaved] = useState<Bookmark>()
  const [error, setError] = useState(false)
  const [available, setAvailable] = useState(false)
  useEffect(() => {
    if (isPrivateChat()) return
    function read() {
      try {
        const value = localStorage.getItem(key)
        const data = value && value.length < 2048 ? JSON.parse(value) : null
        setSaved(typeof data?.id === 'string' && typeof data.heading === 'string' ? data : undefined)
        setAvailable(true)
      } catch { setAvailable(false) }
    }
    read()
    const refresh = (event: StorageEvent) => { if (!event.key || event.key === key) read() }
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [key])

  if (!available || headings.length < 2) return
  const match = saved && headings.find(h => h.id === saved.id && h.text === saved.heading)
  function write(heading?: Heading) {
    if (isPrivateChat()) return
    try {
      if (heading) {
        // Block IDs include the MDX revision. Never restore a stale character offset.
        const top = document.querySelector('.article-actions[data-stuck]')?.getBoundingClientRect().bottom ?? 0
        let block: string | undefined
        let node = document.getElementById(heading.id)?.nextElementSibling
        while (node instanceof HTMLElement && !node.matches('h2, h3')) {
          const rect = node.getBoundingClientRect()
          if (rect.top >= window.innerHeight) break
          if (rect.bottom > top + 12 && node.matches('p[data-aju]')) {
            block = node.dataset.aju
            break
          }
          node = node.nextElementSibling
        }
        const value = { id: heading.id, heading: heading.text, block }
        localStorage.setItem(key, JSON.stringify(value))
        setSaved(value)
      } else {
        localStorage.removeItem(key)
        setSaved(undefined)
      }
      setError(false)
    } catch { setError(true) }
  }
  function restore() {
    if (!match) return
    const block = saved?.block
    const paragraph = typeof block === 'string' &&
      document.querySelector<HTMLElement>('main > p[data-aju="' + CSS.escape(block) + '"]')
    const target = paragraph || document.getElementById(match.id)
    if (!target) return
    target.tabIndex = -1
    target.focus({ preventScroll: true })
    target.scrollIntoView({ block: 'start', behavior: 'instant' })
  }
  return { saved, match, error, write, restore }
}
