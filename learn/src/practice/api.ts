export function personal() {
  return typeof document !== 'undefined' && !!document.querySelector('meta[name="learn-mode"][content="personal"]')
}

export async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  if (!personal()) throw Error('当前为独立练习模式。')
  const response = await fetch(path, {
    method,
    ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(method === 'GET' ? 8000 : 185000),
  }).catch(() => {
    throw Error('暂时无法连接个人服务。草稿留在当前页面，请稍后重试。')
  })
  const data = await response.json()
  if (!response.ok) throw Error(data.error || '请求失败，请稍后重试。')
  return data
}
export const getError = (e: unknown) => (e instanceof Error ? e.message : '操作失败，请重试。')
export function read<T>(key: string, fallback: T, session = false): T {
  try {
    return JSON.parse((session ? sessionStorage : localStorage).getItem(key) ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}
export function remember(key: string, data: unknown, session = false) {
  try {
    const store = session ? sessionStorage : localStorage
    if (data === null) store.removeItem(key)
    else store.setItem(key, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}
