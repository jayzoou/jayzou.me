import { toolTracker, type ToolEvent } from './toolTrace'
import type { UIMessageChunk } from 'ai'
import { traceSchema, type TraceEvent } from '../../../shared/ai/trace'
import type { ChatIssue } from './chatSession'

type Outcome = ChatIssue['kind'] | 'complete'
type Reading = { at: number; event: TraceEvent | ToolEvent }
export interface TurnTrace {
  turn: number
  retry: boolean
  input: number
  history: number
  sent?: number
  headers?: number
  events: Reading[]
  chunks: number
  chars: number
  tools: number
  first?: number
  last?: number
  streamEnd?: number
  firstRender?: number
  finalRender?: number
  end?: number
  outcome?: Outcome
  ticks: number[]
}

// One recorder per mounted home workspace. No message text, tool arguments or raw response bodies.
export function createChatTrace() {
  let snapshot: TurnTrace | null = null
  let started = 0
  let serial = 0
  let question: string | undefined
  let timer: number | undefined
  const listeners = new Set<() => void>()
  // Preserve arrival order even when several events land within one clock tick.
  let previous = 0
  const elapsed = () => {
    previous = Math.max(previous + 0.000001, performance.now() - started)
    return previous
  }
  function notify() {
    clearTimeout(timer)
    timer = undefined
    listeners.forEach(listener => listener())
  }
  function update(patch: Partial<TurnTrace>, batch = false) {
    if (!snapshot) return
    snapshot = { ...snapshot, ...patch }
    if (!listeners.size) return
    if (!batch) notify()
    else if (timer === undefined) timer = window.setTimeout(notify, 60)
  }
  function clear() {
    question = undefined
    snapshot = null
    notify()
  }
  return {
    snapshot: () => snapshot,
    subscribe(fn: () => void) {
      listeners.add(fn)
      return () => {
        listeners.delete(fn)
        if (!listeners.size) { clearTimeout(timer); timer = undefined }
      }
    },
    clear,
    begin(id: string, input: number, retry: boolean) {
      previous = 0
      started = performance.now()
      question = id
      snapshot = { turn: ++serial, retry, input, history: 0, events: [], ticks: [], chars: 0, chunks: 0, tools: 0 }
      notify()
    },
    request(history: number) {
      update({ history, sent: elapsed() })
    },
    receiver() {
      const turn = serial
      const track = toolTracker()
      let reports = 0
      function current() { return snapshot?.turn === turn && !snapshot.outcome }
      return {
        headers() { if (current()) update({ headers: elapsed() }) },
        chunk(chunk: UIMessageChunk) {
          if (!snapshot || !current()) return
          const at = elapsed()
          const tool = track(chunk)
          if (tool) {
            update({ events: [...snapshot.events, { event: tool, at }],
              tools: snapshot.tools + Number(tool.phase === 'result') })
          } else if (chunk.type === 'data-chatTrace' && reports++ < 16) {
            const parsed = traceSchema.safeParse(chunk.data)
            if (parsed.success) update({ events: [...snapshot.events, { event: parsed.data, at }] })
          } else if (chunk.type === 'text-delta' && chunk.delta) {
            update({ first: snapshot.first ?? at, last: at, chunks: snapshot.chunks + 1,
              chars: snapshot.chars + chunk.delta.length,
              ticks: [...snapshot.ticks.slice(-47), at] }, snapshot.chunks > 0)
          } else if (chunk.type === 'finish') update({ streamEnd: at })
        },
      }
    },
    finish(id: string, issue?: ChatIssue) {
      if (id === question && snapshot && !snapshot.outcome) update({ outcome: issue?.kind ?? 'complete', end: elapsed() })
    },
    committed(id: string, final: boolean) {
      if (!snapshot || question !== id || (snapshot.outcome && snapshot.outcome !== 'complete')) return
      if (snapshot.firstRender === undefined) update({ firstRender: elapsed() })
      if (final && snapshot.outcome === 'complete' && snapshot.finalRender === undefined) update({ finalRender: elapsed() })
    },
  }
}
export type ChatTrace = ReturnType<typeof createChatTrace>
type Workspace = { trace: ChatTrace; form: HTMLFormElement; conversation: boolean }
let home: Workspace | undefined
const subscribers = new Set<() => void>()
export const homeChat = {
  snapshot: () => home,
  subscribe(fn: () => void) {
    subscribers.add(fn)
    return () => { subscribers.delete(fn) }
  },
  mount(workspace: Workspace) {
    home = workspace
    subscribers.forEach(listener => listener())
    return () => {
      if (home === workspace) home = undefined
      subscribers.forEach(listener => listener())
    }
  },
}
