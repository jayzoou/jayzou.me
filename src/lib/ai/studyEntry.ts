import { useEffect, useState } from 'react'

export const studyKey = 'jay-learning-v1'

// Keep the planner and its validation code off ordinary article loads.
export function useStudyEntry(path: string | undefined, state: unknown) {
  const [enabled, setEnabled] = useState(false)
  useEffect(() => {
    if (!path) { setEnabled(false); return }
    if (state && typeof state === 'object' && 'study' in state && state.study === true) {
      setEnabled(true)
      return
    }
    const refresh = () => {
      try { setEnabled(!!localStorage.getItem(studyKey)) }
      catch { setEnabled(false) }
    }
    refresh()
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [path, state])
  return enabled
}
