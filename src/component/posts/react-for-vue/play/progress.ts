import type { Topic } from './tasks'

export const names = {
  count: '一次加三罐', bubble: '气泡的重试按钮', draft: '输入框与发送',
  rooms: '切换会话的草稿', effect: '会话的连接与清理', agent: 'Agent 的发送与停止',
} satisfies Record<Topic, string>

export const topics = Object.keys(names) as Topic[]
export type Level = 'basic' | 'deep'
export type Practice = { code?: string; cursor?: number; manual?: boolean; done?: boolean }
export type Progress = { last?: Topic; chapter?: number; items: Partial<Record<Topic, Practice>> }

export const draftLimit = 20_000

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function readProgress(raw: string | null): Progress {
  const progress: Progress = { items: {} }
  if (!raw || raw.length > 800_000) return progress
  let data: unknown
  try { data = JSON.parse(raw) } catch { return progress }
  if (!record(data) || !record(data.items)) return progress
  if (typeof data.chapter === 'number' && Number.isInteger(data.chapter) && data.chapter >= 1 && data.chapter <= 7) {
    progress.chapter = data.chapter
  }
  for (const topic of topics) {
    const item = data.items[topic]
    if (!record(item)) continue
    const practice: Practice = {}
    if (item.done === true) practice.done = true
    if (item.manual === true) practice.manual = true
    if (typeof item.code === 'string' && item.code.length <= draftLimit) {
      practice.code = item.code
      const cursor = item.cursor
      if (typeof cursor === 'number' && Number.isInteger(cursor) && cursor >= 0 && cursor <= item.code.length) {
        practice.cursor = cursor
      }
    }
    progress.items[topic] = practice
    if (data.last === topic) progress.last = topic
  }
  return progress
}
