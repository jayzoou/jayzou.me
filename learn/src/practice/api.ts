import { publicEdition, local as browserData, sessionData } from '../edition'
export function personal() {
  return !publicEdition && typeof document !== 'undefined' &&
    ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) && !!document.querySelector('meta[name="learn-mode"][content="personal"]')
}

type Capabilities = {
  protocolVersion: number
  schemaVersion: number
  storage: string
  storeId: string
  generation: string
  maintenance?: boolean
  readOnly?: boolean
  operations: string[]
  sources?: Record<string, string>
}

let pinned: string | undefined
let notice = ''
export const storageNotice = () => notice
const offlineMessage = '暂时无法连接个人服务。草稿留在当前页面，请先核对保存状态。'

export async function capabilities() {
  if (publicEdition || !personal()) throw Error('当前为独立练习模式。')
  const response = await fetch('/api/capabilities', { cache: 'no-store', signal: AbortSignal.timeout(8000) })
    .catch(() => { throw Error(offlineMessage) })
  if (response.status === 404) {
    if (pinned && pinned !== 'legacy') throw Error('个人服务已降级，请保留草稿并核对数据库。')
    pinned = 'legacy'
    notice = '个人服务尚未升级。沿用旧接口，暂不支持换库保护和提交回执。'
    return null
  }
  if (!response.ok) throw Error('无法确认个人服务版本，已暂停写入。')
  const info: Capabilities = await response.json()
  const key = info.storeId + '/' + info.generation
  if (pinned && pinned !== key) throw Error('个人库已切换或恢复，请保留草稿，刷新页面后对照。')
  pinned = key
  if (info.protocolVersion !== 1 || info.schemaVersion !== 1 || info.storage !== 'sqlite' ||
      !info.storeId || !info.generation || !info.operations?.includes('receipts') || info.readOnly) {
    notice = '当前数据库尚未升级或协议不兼容，仅可查看。请先另存草稿。'
    return { ...info, readOnly: true }
  }
  notice = info.maintenance ? '个人库维护中，仅可查看。请保留草稿。' : ''
  return info
}

export async function request<T>(path: string, method = 'GET', body?: unknown, operationId?: string): Promise<T> {
  if (publicEdition || !personal()) throw Error('当前为独立练习模式。')
  const info = await capabilities()
  const write = method !== 'GET'
  if (write && !info?.operations?.includes('learning-records')) {
    let switched = false
    try { switched = !!browserData.getItem('jay.learning.target.v1') } catch { /* Older services may lack storage. */ }
    if (switched) throw Error('服务已降级，暂停写入，请先核对个人库。')
  }
  if (write && (info?.readOnly || info?.maintenance)) throw Error(notice)
  if (path.startsWith('/api/learning') && !info?.operations?.includes('learning-records'))
    throw Error('当前服务不支持个人保存，请保留草稿并核对版本。')
  const headers = new Headers()
  if (write) headers.set('Content-Type', 'application/json')
  // An older server ignores custom headers. Use a route it cannot accidentally execute.
  if (write && info) {
    headers.set('X-Store-Id', info.storeId)
    headers.set('X-Store-Generation', info.generation)
    path = path.replace('/api/', '/api/v1/')
  }
  const tracked = write && info && !/\/(assist|follow-up|interviews|projects)(\/|$)/.test(path)
  const operation = tracked ? operationId ?? crypto.randomUUID() : undefined
  if (operation) headers.set('X-Operation-Id', operation)
  const send = async () => {
    const response = await fetch(path, {
      method, headers, body: JSON.stringify(body), signal: AbortSignal.timeout(write ? 185000 : 8000),
    })
    return { response, data: await response.json() }
  }
  const { response, data } = await send().catch(async () => {
    if (operation) {
      const receipt = await fetch('/api/operations/' + operation, { signal: AbortSignal.timeout(8000) }).catch(() => null)
      // Reconstruct the result from the original committed receipt. Never retry an unconfirmed action.
      if (receipt?.ok) return send().catch(() => { throw Error('操作已提交。请刷新后对照，勿重复提交。') })
    }
    throw Error(offlineMessage)
  })
  if (!response.ok) throw Error(data.error || '请求失败，请稍后重试。')
  return data
}
export const getError = (e: unknown) => (e instanceof Error ? e.message : '操作失败，请重试。')
export function read<T>(key: string, fallback: T, session = false): T {
  try {
    return JSON.parse((session ? sessionData : browserData).getItem(key) ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}
export function remember(key: string, data: unknown, session = false) {
  try {
    const store = session ? sessionData : browserData
    if (data === null) store.removeItem(key)
    else store.setItem(key, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}
