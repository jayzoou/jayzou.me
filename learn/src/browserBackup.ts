import { publicEdition, local, sessionData } from './edition'
import { courseGroups, progressKey } from './course'
type StorageName = 'local' | 'session'
type Entry = { storage: StorageName; key: string; value: string }
const rules: Record<StorageName, [string, RegExp][]> = {
  local: [
    ['已归档草稿', /^jay\.held\.v1\./],
    ['待提交记录', /^jay\.pending\.v1\./],
    ['课程进度', new RegExp('^(' + courseGroups.map(group => progressKey(group).replaceAll('.', '\\.')).join('|') + ')$')],
    ['答题和复习', /^jay\.practice\.v1\./],
    ['文档草稿', /^jay\.(plan\.v2\.|studio\.v1\.own$)/],
    ['实作和验证', /^jay\.studio\.v1\./],
    ['项目交接', /^jay\.project\.v2\./],
    ['排障和教学示例', /^jay\.(rag\.diagnosis|coach\.lesson\.preferences)\.v1$/],
    ['练习位置和偏好', /^(jay\.(studio\.lastDocument$|interview\.active\.|drill\.(personal|browser)\.)|workbench\.(subject$|active(\.|$)))/],
  ],
  session: [
    ['答题与面试草稿', /^(jay\.(draft\.(personal|browser)\.|interview\.draft\.)|workbench\.draft\.)/],
    ['临时演示资料', /^jay\.learn\.(coach|guide)\.session\.v1$/],
  ],
}
const group = (storage: StorageName, key: string) => rules[storage].find(([, re]) => re.test(key))?.[0]

function collect(storage: StorageName) {
  const source = storage === 'local' ? local : sessionData
  const entries: Entry[] = []
  for (const key of source.keys()) {
    if (!key || !group(storage, key)) continue
    if (publicEdition && /^(?:workbench\.|jay\.(?:pending\.|interview\.|(?:draft|drill)\.personal\.))/.test(key)) continue
    const value = source.getItem(key)
    if (value === null) throw Error('存储已改变')
    entries.push({ storage, key, value })
  }
  return entries.sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0)
}

export function scan() {
  const entries: Entry[] = []
  const unavailable: StorageName[] = []
  for (const storage of ['local', 'session'] as const) {
    try {
      const rows = collect(storage)
      if (JSON.stringify(rows) !== JSON.stringify(collect(storage))) throw Error('存储已改变')
      entries.push(...rows)
    } catch { unavailable.push(storage) }
  }
  return { origin: location.origin, unavailable, entries }
}

export function overview(entries: Entry[]) {
  const counts = new Map<string, number>()
  let malformed = 0
  let attempts = 0
  for (const { storage, key, value } of entries) {
    const label = group(storage, key)
    if (!label) throw Error('未知条目')
    counts.set(label, (counts.get(label) ?? 0) + 1)
    if (key.startsWith('workbench.') && storage === 'local') continue
    try {
      const item: unknown = JSON.parse(value)
      if (key.startsWith('jay.practice.v1.')) {
        if (!item || typeof item !== 'object' || !('attempts' in item) || !Array.isArray(item.attempts)) malformed++
        else attempts += item.attempts.length
      }
    } catch { malformed++ }
  }
  return { counts, malformed, attempts }
}

async function digest(data: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(data))
  const result = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(result), n => n.toString(16).padStart(2, '0')).join('')
}

const format = 'jay-learning-browser-v1'
export async function pack(state: ReturnType<typeof scan>, includeSession: boolean) {
  const entries = state.entries.filter(e => e.storage === 'local' || includeSession)
  const payload = { ...state, entries, includeSession, exportedAt: new Date().toISOString(), exportId: crypto.randomUUID() }
  return JSON.stringify({ format, payload, sha256: await digest(payload) })
}

// Reconstruct both key spaces in memory only. Never populate the user's storage on verification.
export async function verify(text: string) {
  const file: unknown = JSON.parse(text)
  if (!file || typeof file !== 'object' || !('format' in file) || file.format !== format ||
    !('payload' in file) || !('sha256' in file) || file.sha256 !== await digest(file.payload)) throw Error()
  const payload = file.payload
  if (!payload || typeof payload !== 'object' || !('entries' in payload) || !Array.isArray(payload.entries) ||
    !('origin' in payload) || typeof payload.origin !== 'string' ||
    !('unavailable' in payload) || !Array.isArray(payload.unavailable)) throw Error()
  const restored = new Map<string, string>()
  for (const item of payload.entries) {
    if (!item || (item.storage !== 'local' && item.storage !== 'session') ||
      typeof item.key !== 'string' || typeof item.value !== 'string' || !group(item.storage, item.key)) throw Error()
    const id = JSON.stringify([item.storage, item.key])
    if (restored.has(id)) throw Error()
    restored.set(id, item.value)
  }
  return { count: restored.size, origin: new URL(payload.origin).origin, partial: !!payload.unavailable.length }
}
