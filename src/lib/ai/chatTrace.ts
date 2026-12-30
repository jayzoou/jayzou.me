import { toolTracker, type ToolEvent } from './toolTrace'
import type { UIMessageChunk } from 'ai'
import { traceReceipt, traceSchema, type TraceEvent } from '../../../shared/ai/trace'
import type { ChatIssue } from './chatSession'

type Outcome = ChatIssue['kind'] | 'complete'
type Reading = { at: number; event: TraceEvent | ToolEvent }
export type TextSample = { at: number; chunks: number; chars: number; updates: number; rendered: number }
export interface TurnTrace {
  turn: number
  retry: boolean
  input: number
  history: number
  sent?: number
  headers?: number
  sse?: boolean
  bytes: number
  reads: number
  events: Reading[]
  verified?: boolean
  incomplete?: boolean
  finishReason?: Extract<UIMessageChunk, { type: 'finish' }>['finishReason']
  chunks: number
  chars: number
  tools: number
  first?: number
  last?: number
  streamEnd?: number
  firstRender?: number
  finalRender?: number
  citations?: number[]
  end?: number
  outcome?: Outcome
  updates: number
  rendered: number
  samples: TextSample[]
}

// Keep the opening and the latest boundary even on long replies. Each sample
// is cumulative so skipping intermediate frames never changes the totals.
function append(samples: TextSample[], sample: TextSample) {
  const history = samples.length < 128 ? samples : samples.filter((_, i) => i < 8 || i % 2 === 0)
  return [...history, sample]
}

// One recorder per mounted home workspace. No message text, tool arguments or raw response bodies.
export function createChatTrace() {
  let snapshot: TurnTrace | null = null
  let started = 0
  let serial = 0
  let question: string | undefined
  let timer: number | undefined
  const lengths = new Map<number, number>()
  const citations = new Map<number, number[]>()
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
    lengths.clear()
    citations.clear()
    question = undefined
    snapshot = null
    notify()
  }
  return {
    snapshot: () => snapshot,
    activeId: () => question,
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
      lengths.clear()
      citations.clear()
      snapshot = { turn: ++serial, retry, input, history: 0, events: [], samples: [],
        chars: 0, chunks: 0, tools: 0, reads: 0, bytes: 0, updates: 0, rendered: 0 }
      notify()
    },
    request(history: number) {
      update({ history, sent: elapsed() })
    },
    receiver() {
      const turn = serial
      const track = toolTracker(() => update({ incomplete: true }))
      let reports = 0
      let models = 0
      let toolEvents = 0
      function current() { return snapshot?.turn === turn && !snapshot.outcome }
      return {
        headers(sse: boolean) { if (current()) update({ headers: elapsed(), sse }) },
        read(bytes: number) {
          if (current() && snapshot) update({ reads: snapshot.reads + 1, bytes: snapshot.bytes + bytes }, true)
        },
        chunk(chunk: UIMessageChunk) {
          if (!snapshot || !current()) return
          const at = elapsed()
          if (chunk.type.startsWith('tool-')) toolEvents++
          const tool = track(chunk)
          if (tool) {
            update({ events: [...snapshot.events, { event: tool, at }],
              tools: snapshot.tools + Number(tool.phase === 'result') })
          } else if (chunk.type === 'data-chatTrace') {
            if (snapshot.verified || snapshot.streamEnd !== undefined) { update({ incomplete: true }); return }
            const receipt = traceReceipt.safeParse(chunk.data)
            if (receipt.success) {
              if (receipt.data.reports === reports && receipt.data.models === models && receipt.data.toolEvents === toolEvents) update({ verified: true })
              else update({ incomplete: true })
              return
            }
            if (++reports > 16) { update({ incomplete: true }); return }
            const parsed = traceSchema.safeParse(chunk.data)
            if (!parsed.success) { update({ incomplete: true }); return }
            if (parsed.data.stage === 'model') models++
            update({ events: [...snapshot.events, { event: parsed.data, at }] })
          } else if (chunk.type === 'text-delta' && chunk.delta) {
            const chunks = snapshot.chunks + 1
            const chars = snapshot.chars + chunk.delta.length
            const { samples, rendered, updates } = snapshot
            update({ first: snapshot.first ?? at, last: at, chunks, chars,
              samples: append(samples, { at, chunks, chars, rendered, updates }) }, chunks > 1)
          } else if (chunk.type === 'finish') update({ streamEnd: at, finishReason: chunk.finishReason })
        },
      }
    },
    finish(id: string, issue?: ChatIssue) {
      if (id === question && snapshot && !snapshot.outcome) update({ outcome: issue?.kind ?? 'complete', end: elapsed() })
    },
    // Count only committed, clickable citation controls. Raw text may contain invalid markers.
    cited(id: string, part: number, slots: number[]) {
      if (!snapshot || question !== id || snapshot.outcome !== 'complete') return
      citations.set(part, slots)
      const visible = [...new Set([...citations.values()].flat())].sort((a, b) => a - b)
      if (snapshot.citations?.join() !== visible.join()) update({ citations: visible })
    },
    committed(id: string, final: boolean, part = 0, length = 0) {
      if (!snapshot || question !== id || snapshot.finalRender !== undefined) return
      const delta = length - (lengths.get(part) ?? 0)
      if (delta > 0 && snapshot.rendered + delta <= snapshot.chars) {
        lengths.set(part, length)
        const at = elapsed()
        const { samples, chunks, chars } = snapshot
        const updates = snapshot.updates + 1
        const rendered = snapshot.rendered + delta
        update({ firstRender: snapshot.firstRender ?? at, updates, rendered,
          samples: append(samples, { at, chunks, chars, rendered, updates }) }, updates > 1)
      }
      if (final && snapshot.outcome === 'complete' && snapshot.rendered === snapshot.chars) {
        const at = elapsed()
        update({ firstRender: snapshot.firstRender ?? at, finalRender: at })
      }
    },
  }
}
export type ChatTrace = ReturnType<typeof createChatTrace>
type Workspace = {
  trace: ChatTrace; form: HTMLFormElement; conversation: boolean
  suggest: (text: string) => void
  readReply: () => string | undefined
}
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
