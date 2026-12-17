import { useEffect, useState } from 'react'
import { z } from 'zod'
import { revision } from '../../../shared/ai/rag'
import { recordSchema } from '../../../shared/ai/ragHistory'
import { isPrivateChat } from './chatSession'
import { decodeView } from '../ragView'

const storageLimit = 1_000_000
const key = 'jay.rag.learning.v1'
export const maxTurns = 200
const schema = z.strictObject({
  revision: z.literal(revision), hash: z.string().max(100),
  id: z.string().min(1).max(128), records: z.array(recordSchema).min(1).max(maxTurns),
})
export type Transcript = Pick<z.infer<typeof schema>, 'id' | 'records'>
type Mode = 'local' | 'private' | 'off' | 'unavailable'

export function useRagSession() {
  const [mode, setMode] = useState<Mode>('local')
  const [thread, setThread] = useState<Transcript>()
  const [generation, setGeneration] = useState(0)
  const [resumeHash, setResumeHash] = useState<string>()
  useEffect(() => {
    if (isPrivateChat()) { setMode('private'); return }
    try {
      const raw = localStorage.getItem(key)
      if (raw === 'off') setMode('off')
      else if (raw && raw.length <= storageLimit) {
        const result = schema.safeParse(JSON.parse(raw))
        if (result.success && decodeView(result.data.hash)) {
          setThread(result.data)
          setResumeHash(result.data.hash)
        }
      }
    } catch (error) {
      if (!(error instanceof SyntaxError)) setMode('unavailable')
    }
    // Invalidate stale copies on clear, including tabs that have an unfinished request.
    function changed(event: StorageEvent) {
      if (event.key !== key && event.key !== null) return
      if (!event.newValue || event.newValue === 'off') {
        setThread(undefined)
        setGeneration(value => value + 1)
        setMode(event.newValue === 'off' ? 'off' : 'local')
      }
    }
    window.addEventListener('storage', changed)
    return () => window.removeEventListener('storage', changed)
  }, [])

  const write = (chat?: Transcript, hash?: string) => {
    if (isPrivateChat()) return
    try {
      if (!chat) localStorage.removeItem(key)
      else {
        const records = chat.records.slice()
        let data = JSON.stringify({ revision, hash, id: chat.id, records })
        while (data.length > storageLimit && records.length > 1) {
          records.splice(0, Math.ceil(records.length / 10))
          data = JSON.stringify({ revision, hash, id: chat.id, records })
        }
        localStorage.setItem(key, data)
      }
      setMode('local')
    } catch { setMode('unavailable') }
  }

  function remember(chat?: Transcript, hash?: string) {
    setThread(chat)
    if (mode === 'local' || (!chat && mode === 'unavailable')) write(chat, hash)
  }
  function setLocal(enabled: boolean, hash: string) {
    if (mode === 'private' || isPrivateChat()) return
    if (enabled) write(thread, hash)
    else {
      try { localStorage.setItem(key, 'off'); setMode('off') }
      catch { setMode('unavailable') }
    }
  }
  return { mode, thread, resumeHash, remember, setLocal, generation }
}
export type TutorThread = Omit<ReturnType<typeof useRagSession>, 'resumeHash' | 'setLocal' | 'generation'> & {
  setLocal: (enabled: boolean) => void
}
