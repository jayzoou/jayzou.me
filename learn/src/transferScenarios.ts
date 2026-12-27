export const asyncCases = ['成功返回', '抛出异常', '超时后迟到', '取消后迟到'] as const
type AsyncCase = typeof asyncCases[number]

// A cooperative wait can be stopped. A queued response still needs a commit check.
export async function runRequest(mode: AsyncCase, stop: AbortSignal) {
  const trace = ['发起请求']
  const controller = new AbortController()
  const abort = () => controller.abort('cancel')
  const history: string[] = []
  let active = 1
  let timer: ReturnType<typeof setTimeout> | undefined
  let wake: (() => void) | undefined
  let status = 'ok'
  const settle = () => {
    if (controller.signal.aborted) {
      trace.push('迟到结果已拦截')
      return
    }
    history.push('10%')
    trace.push('写入一次')
  }
  const onAbort = () => {
    status = controller.signal.reason === 'timeout' ? 'timeout' : 'cancel'
    trace.push('撤销写入资格')
    wake?.()
  }
  controller.signal.addEventListener('abort', onAbort)
  stop.addEventListener('abort', abort)
  try {
    if (stop.aborted) abort()
    if (!controller.signal.aborted) {
      await new Promise<void>(resolve => {
        wake = resolve
        timer = setTimeout(() => {
          if (mode === '超时后迟到') controller.abort('timeout')
          else if (mode === '取消后迟到') abort()
          else resolve()
        }, 15)
      })
    }
    if (!controller.signal.aborted && mode === '抛出异常') throw new Error('read failed')
    settle()
  } catch (error) {
    if (!(error instanceof Error) || error.message !== 'read failed') throw error
    status = 'error'
    trace.push('捕获读取异常')
  } finally {
    clearTimeout(timer)
    wake = undefined
    stop.removeEventListener('abort', abort)
    controller.signal.removeEventListener('abort', onAbort)
    active--
    trace.push('释放资源')
  }
  return { status, writes: history.length, active, trace }
}

export type Packet = 'delta' | 'done' | 'error' | 'cancel' | 'EOF'
export type Cursor = {
  turn: number
  room: 'A' | 'B'
  text: string
  state: 'receiving' | 'broken' | 'cancelled' | 'failed' | 'complete'
  history: string[]
  partials: string[]
  dropped: number
}
export function newStream(): Cursor {
  return { turn: 1, room: 'A', text: '', state: 'receiving', history: [], partials: [], dropped: 0 }
}
export function restart(s: Cursor, room: Cursor['room']): Cursor {
  const partials = s.text && s.state !== 'complete' ? [...s.partials, s.room + s.turn + ' · ' + s.text] : s.partials
  return { ...s, room, turn: s.turn + 1, text: '', state: 'receiving', partials }
}
export function receive(s: Cursor, turn: number, event: Packet, text = ''): Cursor {
  if (turn !== s.turn || s.state !== 'receiving') return { ...s, dropped: s.dropped + 1 }
  if (event === 'delta') return { ...s, text: s.text + text }
  if (event === 'done' && s.text.trim()) {
    return { ...s, state: 'complete', history: [...s.history, s.room + s.turn + ' · ' + s.text] }
  }
  return { ...s, state: event === 'cancel' ? 'cancelled' : event === 'EOF' ? 'broken' : 'failed' }
}

// The Python demo emits a named event and one JSON data line per frame.
export function readDemo(s: Cursor, chunks: Uint8Array[], cancelled = false): Cursor {
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let buffer = ''
  let next = s
  try {
    for (const chunk of chunks) {
      buffer += decoder.decode(chunk, { stream: true })
      const blocks = buffer.split(/\r?\n\r?\n/)
      buffer = blocks.pop() ?? ''
      for (const block of blocks) {
        const [name, line] = block.split(/\r?\n/)
        if (!line?.startsWith('data: ')) return receive(next, s.turn, 'error')
        const value: unknown = JSON.parse(line.slice(6))
        if (name === 'event: source') continue
        if (name === 'event: delta' && typeof value === 'string') next = receive(next, s.turn, 'delta', value)
        else if (name === 'event: done' && value === 'sample') return receive(next, s.turn, 'done')
        else return receive(next, s.turn, 'error')
      }
    }
    decoder.decode()
  } catch {
    return receive(next, s.turn, 'error')
  }
  return receive(next, s.turn, cancelled ? 'cancel' : 'EOF')
}
