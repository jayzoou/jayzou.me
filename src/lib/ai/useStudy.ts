import { studyKeyFor } from '../../../shared/ai/chapters'
import { useEffect, useState } from 'react'
import { z } from 'zod'
import { studySchema, type Study } from '../../../shared/ai/study'
import { sourceReferenceSchema } from '../../../shared/ai/contracts'
import { isPrivateChat } from './chatPrivacy'
import { published, stepsFor } from './learning'
import { studyKey as key } from './studyEntry'

const savedStudy = z.object({
  plan: studySchema,
  done: z.array(z.string().max(256)).max(100),
  bookmark: sourceReferenceSchema.optional(),
})
export type Progress = z.infer<typeof savedStudy>
// Plans and completed exercises use independent keys. An unavailable store keeps
// changes in this tab, including an explicit clear, until storage changes again.
function progressStore<T>(name: string, parse: (raw: string) => T | undefined) {
  let temporary: T | undefined
  let fallback: T | null | undefined
  function read(privateMode: boolean) {
    if (privateMode) return temporary
    if (fallback !== undefined) return fallback ?? undefined
    try {
      const raw = localStorage.getItem(name)
      return raw && raw.length <= 32000 ? parse(raw) : undefined
    } catch { return }
  }
  function subscribe(privateMode: boolean, refresh: () => void) {
    const changed = (event: StorageEvent) => {
      if (!privateMode && (event.key === name || event.key === null)) { fallback = undefined; refresh() }
    }
    window.addEventListener('storage', changed)
    window.addEventListener(name, refresh)
    return () => {
      window.removeEventListener('storage', changed)
      window.removeEventListener(name, refresh)
    }
  }
  function save(privateMode: boolean, value?: T) {
    if (isPrivateChat() !== privateMode) return
    if (privateMode) temporary = value
    else {
      try {
        if (value !== undefined) localStorage.setItem(name, JSON.stringify(value))
        else localStorage.removeItem(name)
        fallback = undefined
      } catch { fallback = value ?? null }
    }
    window.dispatchEvent(new Event(name))
  }
  return { read, subscribe, save, volatile: () => fallback !== undefined }
}

const routes = progressStore<Progress>(key, raw => {
  const { plan, done, bookmark } = savedStudy.parse(JSON.parse(raw))
  const steps = stepsFor(plan)
  if (!steps.length || plan.topic === 'diagnosis') return
  return { plan, done: [...new Set(done.filter(p => published(p)?.path === p))],
    bookmark: steps.some(s => bookmark && s.article.path === studyKeyFor(bookmark.path, bookmark.anchor)) ? bookmark : undefined }
})
const diagnosis = progressStore<true>('jay-learning-rag-check-v1', raw => raw === 'true' ? true : undefined)

function useProgress<T>(store: ReturnType<typeof progressStore<T>>, privateMode: boolean) {
  const [state, setState] = useState<{ progress?: T; volatile: boolean; privateMode: boolean }>()
  useEffect(() => {
    const refresh = () => setState({ progress: store.read(privateMode), volatile: privateMode || store.volatile(), privateMode })
    refresh()
    return store.subscribe(privateMode, refresh)
  }, [privateMode, store])
  return {
    progress: state?.privateMode === privateMode ? state.progress : undefined,
    volatile: privateMode || !!state?.volatile,
    save: (value?: T) => store.save(privateMode, value),
  }
}

export function useDiagnosisProgress(privateMode: boolean) {
  return useProgress(diagnosis, privateMode)
}

export function nextStep(plan: Study, progress?: Progress) {
  const remaining = stepsFor(plan).filter(s => !progress?.done.includes(s.article.path))
  return remaining.find(s => progress?.bookmark && s.article.path === studyKeyFor(progress.bookmark.path, progress.bookmark.anchor)) ?? remaining[0]
}

export function useStudy(privateMode: boolean) {
  const { progress, volatile, save } = useProgress(routes, privateMode)
  function complete(path: string) {
    if (!progress) return
    const done = progress.done.includes(path) ? progress.done.filter(p => p !== path) : [...progress.done, path].slice(-100)
    save({ ...progress, done, bookmark: progress.bookmark && studyKeyFor(progress.bookmark.path, progress.bookmark.anchor) === path ? undefined : progress.bookmark })
  }
  return { progress, volatile, save, complete }
}
export type StudyState = ReturnType<typeof useStudy>
