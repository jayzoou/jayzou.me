import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { isPrivateChat } from '../../../../lib/ai/chatPrivacy'
import { draftLimit, readProgress, topics, type Level, type Practice, type Progress } from './progress'
import type { Topic } from './tasks'

const prefix = 'jay-react-for-vue-v1:'
const levelKey = prefix + 'level'

export function preferredLevel() {
  try { return !isPrivateChat() && localStorage.getItem(levelKey) === 'deep' }
  catch { return false }
}

export function rememberLevel(deep: boolean) {
  try {
    if (!isPrivateChat()) localStorage.setItem(levelKey, deep ? 'deep' : 'basic')
  } catch { /* The URL still identifies the selected level. */ }
}

type Snapshot = { progress: Progress; saved: boolean }
const empty: Progress = { items: {} }

function read(level: Level): Snapshot {
  try {
    if (!isPrivateChat()) return { progress: readProgress(localStorage.getItem(prefix + level)), saved: true }
  } catch { /* Keep this lesson usable when access to local storage is denied. */ }
  return { progress: empty, saved: false }
}

function oversized(progress: Progress) {
  return topics.filter(topic => (progress.items[topic]?.code?.length ?? 0) > draftLimit)
}

function write(level: Level, progress: Progress) {
  try {
    if (isPrivateChat()) return false
    const items = { ...progress.items }
    // A large paste stays in memory without blocking saves for the other five exercises.
    const large = oversized(progress)
    if (large.length) {
      const previous = readProgress(localStorage.getItem(prefix + level))
      for (const topic of large) {
        const last = previous.items[topic]
        items[topic] = { ...items[topic], code: last?.code, cursor: last?.cursor }
      }
    }
    localStorage.setItem(prefix + level, JSON.stringify({ ...progress, items }))
    return true
  } catch { return false }
}

export function useProgress(level: Level, activeId: string) {
  const initial = { progress: empty, saved: false }
  const [books, show] = useState({ basic: initial, deep: initial })
  const latest = useRef(books)
  const update = useCallback((key: Level, snapshot: Snapshot) => {
    latest.current = { ...latest.current, [key]: snapshot }
    show(latest.current)
  }, [])

  useLayoutEffect(() => {
    for (const key of ['basic', 'deep'] as const) update(key, read(key))
    function sync(event: StorageEvent) {
      for (const key of ['basic', 'deep'] as const) {
        const current = latest.current[key]
        if ((event.key === null || event.key === prefix + key) && current.saved && !oversized(current.progress).length) {
          update(key, read(key))
        }
      }
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [update])

  // Write on the input event, independently of preview debounce or page unload.
  const commit = useCallback((edit: (current: Progress) => Progress, target = level) => {
    const current = latest.current[target]
    const progress = edit(current.progress)
    update(target, { progress, saved: write(target, progress) })
  }, [level, update])

  const previous = useRef(activeId)
  useEffect(() => {
    // Changing level or clearing progress must not count the visible chapter again.
    if (previous.current === activeId) return
    previous.current = activeId
    const chapter = Number(activeId.match(/^heading-([1-7])$/)?.[1])
    if (chapter) commit(progress => ({ ...progress, chapter }))
  }, [activeId, commit])

  function practice(topic: Topic, patch: Practice = {}, target = level) {
    commit(progress => ({
      ...progress, last: topic,
      items: { ...progress.items, [topic]: { ...progress.items[topic], ...patch } },
    }), target)
  }

  function clear() {
    try {
      const privateMode = isPrivateChat()
      if (!privateMode) localStorage.removeItem(prefix + level)
      update(level, { progress: empty, saved: !privateMode })
      return true
    } catch { return false }
  }

  return { ...books[level], practice, clear }
}
