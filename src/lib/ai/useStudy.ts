import { studyKeyFor } from '../../../shared/ai/chapters'
import { useEffect, useState } from 'react'
import { z } from 'zod'
import { studySchema, type Study } from '../../../shared/ai/study'
import { sourceReferenceSchema } from '../../../shared/ai/contracts'
import { isPrivateChat } from './chatSession'
import { published, stepsFor } from './learning'
import { studyKey as key } from './studyEntry'

const savedStudy = z.object({
  plan: studySchema,
  done: z.array(z.string().max(256)).max(100),
  bookmark: sourceReferenceSchema.optional(),
})
export type Progress = z.infer<typeof savedStudy>
let temporary: Progress | undefined
let fallback: Progress | null | undefined

function read(privateMode: boolean) {
  if (privateMode) return temporary
  if (fallback !== undefined) return fallback ?? undefined
  try {
    const raw = localStorage.getItem(key)
    if (!raw || raw.length > 32000) return
    const { plan, done, bookmark } = savedStudy.parse(JSON.parse(raw))
    const steps = stepsFor(plan)
    if (!steps.length) return
    return { plan, done: [...new Set(done.filter(p => published(p)?.path === p))],
      bookmark: steps.some(s => bookmark && s.article.path === studyKeyFor(bookmark.path, bookmark.anchor)) ? bookmark : undefined }
  } catch { return }
}

export function nextStep(plan: Study, progress?: Progress) {
  const remaining = stepsFor(plan).filter(s => !progress?.done.includes(s.article.path))
  return remaining.find(s => progress?.bookmark && s.article.path === studyKeyFor(progress.bookmark.path, progress.bookmark.anchor)) ?? remaining[0]
}

export function useStudy(privateMode: boolean) {
  const [progress, setProgress] = useState<Progress>()
  const [volatile, setVolatile] = useState(false)
  useEffect(() => {
    const refresh = () => {
      setProgress(read(privateMode))
      setVolatile(privateMode || fallback !== undefined)
    }
    const changed = (event: StorageEvent) => {
      if (!privateMode && (event.key === key || event.key === null)) { fallback = undefined; refresh() }
    }
    refresh()
    window.addEventListener('storage', changed)
    window.addEventListener(key, refresh)
    return () => {
      window.removeEventListener('storage', changed)
      window.removeEventListener(key, refresh)
    }
  }, [privateMode])
  function save(value?: Progress) {
    if (isPrivateChat() !== privateMode) return
    if (privateMode) temporary = value
    else {
      try {
        if (value) localStorage.setItem(key, JSON.stringify(value))
        else localStorage.removeItem(key)
        fallback = undefined
      } catch { fallback = value ?? null }
    }
    window.dispatchEvent(new Event(key))
  }
  function complete(path: string) {
    if (!progress) return
    const done = progress.done.includes(path) ? progress.done.filter(p => p !== path) : [...progress.done, path].slice(-100)
    save({ ...progress, done, bookmark: progress.bookmark && studyKeyFor(progress.bookmark.path, progress.bookmark.anchor) === path ? undefined : progress.bookmark })
  }
  return { progress, volatile, save, complete }
}
export type StudyState = ReturnType<typeof useStudy>
