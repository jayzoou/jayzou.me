import { createContext, useContext, useEffect, useState } from 'react'
import { lessonMode } from '../event-loop/lessonMode'
import type { Sample } from './record'
import type { Replay } from './replay'

export type Session = { replay?: Replay; back?: string; ready: boolean }
export const session = createContext<Session>({ ready: false })

export function useSamples(from: number, to: number, wait = false, triggered = 0) {
  const mode = useContext(lessonMode)
  const { ready } = useContext(session)
  const key = [from, to, wait, triggered].join('-')
  const [result, save] = useState<{ key: string; rows?: Sample[] }>()
  useEffect(() => {
    if (!ready || mode === 'read') return
    let active = true
    void import('./record').then(async ({ record }) => {
      if (!active) return
      const rows = await record(from, Math.sign(to - from), Math.abs(to - from), wait)
      if (active) save({ key, rows })
    }).catch(() => { if (active) save({ key }) })
    return () => { active = false }
  }, [from, to, wait, key, mode, ready])
  const trace = result?.key === key ? result : undefined
  return { rows: trace?.rows, status: !trace ? '准备 Vue 实验…' :
    trace.rows ? 'Vue 3 实测' : 'Vue 未加载，当前为示例' }
}
