import { publicEdition, local } from './edition'
import { useSyncExternalStore } from 'react'
import { capabilities, getError, personal, remember, request } from './practice/api'

type Saved = { key: string; value: unknown; revision: number; recordId?: string }
type Snapshot = { storeId: string; generation: string; records: Saved[]; courseIds?: string[]; studioIds?: string[] }
type Event = 'manual' | 'automatic' | 'diagnosis' | 'reset'
type Job = { value: unknown; revision: number; event?: Event; operation: string }
type Pending = { id: string; key: string; target: string; jobs: Job[] }
type Batch = Pending & { original?: string; busy?: boolean; timer?: number; error?: string; durable?: boolean; recovered?: boolean }

const prefix = 'jay.pending.v1.'
const marker = 'jay.learning.target.v1'
const saved = new Map<string, Saved>()
const batches = new Map<string, Batch>()
const editing = new Map<string, Batch>()
const listeners = new Set<() => void>()
const invalid = new Set<string>()
// Reject a stale public editor without replacing its newer on-disk draft.
const opened = new Map<string, string | null>()
const isDraft = (key: string) => /^(jay\.studio\.v1\.|jay\.plan\.v2\.|jay\.project\.v2\.)/.test(key)
const legacy = new Set<string>()
let studioIds: string[] = []
export const savedTasks = () => personalRecords() ? studioIds : recordKeys('jay.studio.v1.').map(k => k.slice('jay.studio.v1.'.length))
let supportedLessons = new Set<string>()
export const supportsLesson = (uid: string) => !personalRecords() || supportedLessons.has(uid)
let target = ''
let blocked = ''
let warning = ''
let otherStore = false
let latest = ''
let serial = 0
export const personalRecords = () => !!target || !!blocked
export const canSaveRecords = () => !!target && !blocked
export const failedRead = (key: string) => invalid.has(key)
export const hasSaved = (key: string) => saved.has(key)
export const evidenceId = (key: string) => saved.get(key)?.recordId
export const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}
export const version = () => serial
function publish() {
  serial++
  for (const fn of listeners) fn()
}

export async function prepareStorage(path: string) {
  if (publicEdition || !personal() || path === '/backup/') return
  try {
    const info = await capabilities()
    const enabled = info?.operations?.includes('learning-records')
    let prior: string | null = null
    try {
      prior = local.getItem(marker)
      for (const id of local.keys().filter(k => k.startsWith(prefix))) {
        try {
          const original = local.getItem(id) ?? 'null'
          const batch: Pending = JSON.parse(original)
          if (batch.id !== id || typeof batch.key !== 'string' || !Array.isArray(batch.jobs) || !batch.jobs.length ||
            batch.jobs.some(j => typeof j.operation !== 'string' || !Number.isSafeInteger(j.revision))) throw Error()
          batches.set(id, { id, key: batch.key, target: batch.target, jobs: batch.jobs, original, recovered: true, durable: true })
        } catch { warning = '存在无法解析的待提交记录，请先从备份页导出。' }
      }
    } catch { warning = '浏览器暂存不可用，离开页面前请等待工作台确认。' }
    if (!enabled || !info || info.readOnly) {
      if (prior || batches.size || info?.readOnly || info?.sources?.drafts === 'sqlite')
        throw Error('个人库不可用或服务已降级，已暂停写入。')
      return
    }
    target = info.storeId + '/' + info.generation
    try {
      otherStore = !!prior && prior !== target
      if (otherStore) warning = '数据库已切换或恢复，仅显示当前库记录。旧稿仍可从备份页导出。'
      else local.setItem(marker, target)
    } catch { warning = '浏览器暂存不可用，请等待工作台确认后再离开。' }
    const scope = path === '/projects/' ? 'projects' : 'course'
    const data = await request<Snapshot>('/api/learning?scope=' + scope)
    if (data.storeId + '/' + data.generation !== target || !Array.isArray(data.records)) throw Error('个人库已变化，请重新载入。')
    supportedLessons = new Set(data.courseIds)
    studioIds = data.studioIds ?? []
    for (const row of data.records) saved.set(row.key, row)
    if (info.maintenance) warning = '工作台维护中，新改动将暂存等待重试。'
    window.addEventListener('pagehide', flush)
    // Give ordinary same-tab navigation a chance to receive the commit. If the
    // connection stalls the original operation remains available after navigation.
    document.addEventListener('click', event => {
      if (!(event.target instanceof Element) || event.defaultPrevented || event.button ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !editing.size) return
      const anchor = event.target.closest('a')
      if (!anchor || anchor.hasAttribute('download') || anchor.target || anchor.origin !== location.origin ||
          (anchor.pathname === location.pathname && anchor.search === location.search)) return
      event.preventDefault()
      flush()
      const until = Date.now() + 1200
      const follow = () => {
        if (Date.now() >= until || ![...editing.values()].some(b => b.busy)) location.assign(anchor.href)
        else window.setTimeout(follow, 40)
      }
      follow()
    })
    window.addEventListener('beforeunload', event => {
      if ([...editing.values()].some(b => !b.durable)) {
        event.preventDefault()
        event.returnValue = true
      }
    })
  } catch (error) {
    blocked = getError(error) + ' 未载入个人记录，不会切回浏览器写入。'
  } finally { publish() }
}

// Old keys remain migration sources. Never write a fallback over a failed read.
export function readRecord<T>(key: string, fallback: T): T {
  const batch = editing.get(key)
  if (batch) return structuredClone(batch.jobs.at(-1)!.value) as T
  const row = saved.get(key)
  if (row) return structuredClone(row.value) as T
  if (blocked || otherStore) return fallback
  let raw: string | null
  try { raw = local.getItem(key) } catch {
    if (!target) invalid.add(key)
    return fallback
  }
  try {
    if (publicEdition && isDraft(key) && !opened.has(key)) opened.set(key, raw)
    if (raw === null) return fallback
    const value = JSON.parse(raw)
    if (!validLocal(key, value)) throw Error()
    if (target && !legacy.has(key)) {
      legacy.add(key)
      queueMicrotask(publish)
    }
    // Browser results lack a server-side source/version binding. Keep the raw key
    // intact and require a fresh run before a new personal draft can claim them.
    if (target && (key.startsWith('jay.studio.v1.') || key.startsWith('jay.plan.v2.'))) {
      if (value.proof) value.previousProof = value.proof
      delete value.proof
      delete value.ragResult
      value.verified = false
    }
    return value as T
  } catch {
    if (!invalid.has(key)) {
      invalid.add(key)
      if (target) queueMicrotask(publish)
    }
    return fallback
  }
}

function validLocal(key: string, value: unknown) {
  if (key === 'jay.studio.lastDocument') return typeof value === 'string'
  if (!value || typeof value !== 'object') return false
  if (key === 'jay.rag.diagnosis.v1') return Array.isArray(value) && value.length === 3 &&
    value.every(a => a && Array.isArray(a.picked))
  if (Array.isArray(value)) return false
  if (key.startsWith('jay.learn.')) return ['visited','solved','tried','review'].every(k =>
    !(k in value) || Array.isArray(Reflect.get(value, k)))
  if (key.startsWith('jay.studio.v1.') || key.startsWith('jay.plan.v2.')) {
    for (const name of ['source','name','goal','document']) {
      if (name in value && typeof Reflect.get(value, name) !== 'string') return false
    }
    for (const name of ['done','sections','excluded']) {
      if (name in value && !Array.isArray(Reflect.get(value, name))) return false
    }
    for (const name of ['proof', 'previousProof']) {
      if (!(name in value)) continue
      const item: unknown = Reflect.get(value, name)
      if (!item || typeof item !== 'object' || !('version' in item) || item.version !== 1 ||
          !('cases' in item) || !Array.isArray(item.cases) || item.cases.length !== 2 ||
          item.cases.some(c => !c || !Array.isArray(c.request) || typeof c.reply !== 'string')) return false
    }
    if ('ragResult' in value && (!value.ragResult || typeof value.ragResult !== 'object' ||
        !('values' in value.ragResult) || !Array.isArray(value.ragResult.values))) return false
  }
  if (key.startsWith('jay.plan.v2.')) return 'id' in value && key === 'jay.plan.v2.' + value.id &&
    'document' in value && typeof value.document === 'string' && 'file' in value && typeof value.file === 'string'
  if (key.startsWith('jay.studio.v1.') && key !== 'jay.studio.v1.own')
    return 'source' in value && typeof value.source === 'string' && 'done' in value && Array.isArray(value.done)
  return true
}

export function recordKeys(start: string) {
  const keys = new Set([...saved.keys(), ...editing.keys()])
  if (!blocked && !otherStore) {
    try { for (const key of local.keys()) keys.add(key) } catch { /* SQLite may still be available. */ }
  }
  return [...keys].filter(k => k.startsWith(start))
}
export function skipVisit(key: string) {
  if (blocked || invalid.has(key) || [...batches.values()].some(b => b.key === key && b.recovered)) return true
  if (!target || saved.has(key)) return false
  try { return local.getItem(key) !== null } catch { return true }
}

function persist(batch: Batch) {
  const { id, key, target, jobs } = batch
  batch.durable = remember(id, { id, key, target, jobs })
}
export function writeRecord(key: string, value: unknown, event?: Event) {
  if (publicEdition && isDraft(key)) {
    if (invalid.has(key)) return false
    try {
      if (local.getItem(key) !== (opened.get(key) ?? null)) return false
      const raw = JSON.stringify(value)
      local.setItem(key, raw)
      opened.set(key, raw)
      return true
    } catch { return false }
  }
  if (publicEdition || !personalRecords()) return !invalid.has(key) && remember(key, value)
  let batch = editing.get(key)
  if (!batch) {
    batch = { id: prefix + crypto.randomUUID(), key, target, jobs: [] }
    if (blocked || invalid.has(key)) {
      batch.target = ''
      batch.error = blocked || '旧记录无法读取，请先导出原件。'
    }
    batches.set(batch.id, batch)
    editing.set(key, batch)
  }
  // Replace only unsent edits. A verification, reset or in-flight request is immutable.
  const jobs = batch.jobs
  const tail = jobs.at(-1)
  if (tail && !event && !tail.event && (!batch.busy && !batch.error || jobs.length > 1)) jobs.pop()
  const revision = jobs.length ? jobs[jobs.length - 1].revision + 1 : saved.get(key)?.revision ?? 0
  jobs.push({ value: structuredClone(value), revision, event, operation: crypto.randomUUID() })
  persist(batch)
  clearTimeout(batch.timer)
  if (!batch.error && !batch.busy) batch.timer = window.setTimeout(() => void send(batch), event ? 0 : 180)
  publish()
  return !!batch.durable
}

async function hashSource(value: unknown) {
  if (!value || typeof value !== 'object' || !('source' in value) || typeof value.source !== 'string') throw Error('缺少实作源码。')
  const bytes = new TextEncoder().encode(JSON.stringify(value.source))
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(hash)].map(n => n.toString(16).padStart(2, '0')).join('')
}

async function send(batch: Batch) {
  if (publicEdition || batch.busy || !batch.jobs.length || batch.error) return
  batch.busy = true
  publish()
  try {
    if (!canSaveRecords() || batch.target !== target || invalid.has(batch.key))
      throw Error('目标库不同或原记录无法核对，请另存后对照。')
    if (batch.recovered && local.getItem(batch.id) !== batch.original)
      throw Error('这份待提交稿已在其他页面变化，请刷新后核对。')
    const key = batch.key
    while (batch.jobs.length) {
      const { operation, revision, value, event } = batch.jobs[0]
      const validation = event === 'automatic'
        ? { sourceHash: await hashSource(value), testVersion: key.slice('jay.studio.v1.'.length) + '-v1' }
        : {}
      const result = await request<{ revision: number; recordId?: string }>('/api/learning','PUT',
        { key, revision, value, event, ...validation }, operation)
      if (result.revision !== revision + 1) throw Error('写入回执版本不匹配，请先核对记录。')
      // Recovered batches may have committed before the previous page lost its reply.
      // Do not rebase the currently open editor onto a recovered version.
      if (!batch.recovered) {
        const recordId = result.recordId ?? (value && typeof value === 'object' &&
          ('proof' in value || 'ragResult' in value) ? saved.get(key)?.recordId : undefined)
        saved.set(key, { key, value, revision: result.revision, recordId })
      }
      batch.jobs.shift()
      if (batch.jobs.length && !batch.recovered) persist(batch)
    }
    // Another tab may still own this queue. Never remove a newer draft.
    if (!batch.recovered) remember(batch.id, null)
    else {
      try {
        if (local.getItem(batch.id) === batch.original) local.removeItem(batch.id)
      } catch { warning = '提交已确认，但仍有浏览器暂存副本。' }
    }
    batches.delete(batch.id)
    if (editing.get(key) === batch) editing.delete(key)
    latest = batch.recovered ? '待提交操作已确认，请刷新核对最新记录。' : '已保存到本机工作台'
  } catch (error) {
    batch.error = getError(error)
  } finally {
    batch.busy = false
    publish()
  }
}
function flush() {
  for (const batch of editing.values()) void send(batch)
}

export function recordStatus() {
  const note = invalid.size ? '有旧记录无法读取，已保留原件，请从备份页导出。'
    : legacy.size ? '含浏览器旧记录。编辑后会另存到工作台，旧验证需重新运行。' : ''
  return { warning: blocked || warning || note, latest, pending: [...batches.values()] }
}
export function retry(id: string) {
  const batch = batches.get(id)
  if (batch && !batch.busy) {
    batch.error = undefined
    void send(batch)
  }
}
// Keep the draft itself in the backup whitelist. Archiving never resubmits or removes it.
export function archiveRecovered(id: string) {
  const batch = batches.get(id)
  if (!batch?.recovered || batch.busy || !batch.original) return
  try {
    if (local.getItem(id) !== batch.original) throw Error()
    local.setItem('jay.held.v1.' + crypto.randomUUID(), batch.original)
    if (local.getItem(id) !== batch.original) throw Error()
    local.removeItem(id)
    batches.delete(id)
    latest = '已保留浏览器副本，可在备份页导出。'
  } catch { batch.error = '暂时无法归档，原稿仍保留，请下载后刷新。' }
  publish()
}

export function downloadRecord(name: string, value: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

export function usePersonalRecords() {
  const ready = useSyncExternalStore(subscribe, version, () => 0)
  return !!ready && personalRecords()
}
