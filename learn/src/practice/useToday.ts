import { useEffect, useState } from 'react'
import { read, remember } from './api'
import { due, weak, type Row } from './store'

type Pick = { id: string; reason: string }
type Batch = { date: string; items: Pick[]; done: string[]; current?: string }
function rank(q: Row) {
  return due(q) ? 0 : q.pending || q.stage === '待追问' ? 1 : weak(q) ? 2 : !q.answered && !q.lastPractice ? 3 : 4
}
const dayId = () => new Date().toDateString()
function candidates(rows: Row[]) {
  return [...rows]
    .sort(
      (a, b) =>
        rank(a) - rank(b) || (due(a) ? a.reviewAt! - b.reviewAt! : (a.lastPractice ?? 0) - (b.lastPractice ?? 0)),
    )
    .map((q) => ({ id: q.id, reason: ['已到期', '待追问', '薄弱题', '未作答', '巩固'][rank(q)] }))
}
export function useToday(key: string, rows: Row[], ready: boolean) {
  const [saved, set] = useState<{ key: string; batch: Batch }>()
  const [active, focus] = useState(false)
  const [lost, warn] = useState(false)
  const [date, tick] = useState(dayId)
  useEffect(() => {
    const timer = setInterval(() => tick(dayId()), 30000)
    return () => clearInterval(timer)
  }, [])
  const pool = candidates(rows)
  useEffect(() => {
    if (!ready) return
    const local = read<Batch | null>(key, null)
    if (local && local.date === date) set({ key, batch: local })
    else set(undefined)
    focus(Boolean(local?.date === date && local.current && new URLSearchParams(location.search).has('today')))
  }, [date, key, ready])
  const savedBatch = saved?.key === key && saved.batch.date === date ? saved.batch : undefined
  const items = savedBatch?.items.filter((item) => pool.some((p) => p.id === item.id)) ?? []
  const picks = [...items, ...pool.filter((p) => !items.some((i) => i.id === p.id))].slice(0, 3)
  const done = savedBatch?.done.filter((id) => picks.some((i) => i.id === id)) ?? []
  const current = active ? rows.find((r) => r.id === savedBatch?.current) : undefined
  function update(next: Partial<Batch>) {
    const batch = { date, items: picks, done, current: savedBatch?.current, ...next }
    set({ key, batch })
    warn(!remember(key, batch))
  }
  function start(id: string) {
    update({ current: id })
    focus(true)
  }
  function finish(id: string) {
    if (current?.id === id && !done.includes(id)) update({ done: [...done, id] })
  }
  function swap(id: string) {
    const old = pool.findIndex((i) => i.id === id)
    const fresh = [...pool.slice(old + 1), ...pool.slice(0, old)].find((i) => !picks.some((p) => p.id === i.id))
    if (fresh)
      update({
        items: picks.map((p) => (p.id === id ? fresh : p)),
        current: current?.id === id ? fresh.id : savedBatch?.current === id ? undefined : savedBatch?.current,
      })
  }
  return { picks, done, current, lost, swap, start, finish, exit: () => focus(false), resume: savedBatch?.current }
}
