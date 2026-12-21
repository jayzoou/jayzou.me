import { useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useTrial } from './useTrial'
import { useEvidence } from './useEvidence'
import { techs, type Tech } from './techMap'
import type { Manuscript } from './manuscriptData'

export type Phase = 'publish' | 'read' | 'ask'
export type Fault = 'build' | 'js' | 'api' | 'model'

export const faults = [
  ['build', '新构建', 'publish'],
  ['js', '浏览器 JS', 'read'],
  ['api', '问答服务', 'ask'],
  ['model', '千问', 'ask'],
] as const

// One cue drives the caption, diagram and both technology lists.
export const sequence = [
  { phase: 'publish', id: 'components', name: 'MDX', text: '把正文和组件写在一起，交给 Vite 编译。' },
  { phase: 'publish', id: 'highlight', name: 'Shiki', text: '提前为代码上色，浏览器直接显示。' },
  { phase: 'publish', id: 'hydrate', name: 'SidePages', text: '运行 React，生成静态 HTML。' },
  { phase: 'publish', id: 'assets', name: 'AssetTally', text: '给重要脚本加上预加载提示。' },
  { phase: 'publish', id: 'parse', name: 'parse5', text: '从 HTML 提取章节，存成 JSON 供检索。' },
  { phase: 'read', id: 'cat', name: 'SVG', text: '随 HTML 到达，先显示正文和小猫。' },
  { phase: 'read', id: 'react', name: 'React', text: '接好点赞按钮，在你的设备上更新数字。' },
  { phase: 'read', id: 'filters', name: 'React Router', text: '切换页面，无需问答服务。' },
  { phase: 'ask', id: 'bm25', name: 'BM25', text: '在远端服务接到问题后，从章节库找原文。' },
  { phase: 'ask', id: 'qwen', name: '千问', text: '根据问题和找到的原文生成讲解。' },
  { phase: 'ask', id: 'stream', name: 'SSE', text: '让服务端把回答分成小段，逐段传回。' },
  { phase: 'ask', id: 'transport', name: 'AI SDK', text: '在浏览器里拼接文字，更新气泡。' },
] as const

// Extra technologies share a moment with a main step. The automatic tour stays short.
type Cue = typeof sequence[number]['id']
type Focus = { id: Tech['id']; at: Cue; text: string }
const related: Record<Exclude<Tech['id'], Cue>, Omit<Focus, 'id'>> = {
  tables: { at: 'components', text: '识别原稿里的表格，生成网页表格。' },
  anchors: { at: 'highlight', text: '给标题加上 ID，目录和引用就能定位。' },
  lazy: { at: 'components', text: '按页面拆包，打开文章时再取所需脚本。' },
  ci: { at: 'parse', text: '把静态站和问答资料分成两个发布包。' },
  compiler: { at: 'filters', text: '在浏览器的 Worker 里编译代码实验。' },
}
function isRelated(id: Tech['id']): id is keyof typeof related {
  return id in related
}
type Runtime = '构建时' | '服务端' | '浏览器'
function locate(id: Tech['id'], environment?: Runtime): Focus {
  if (id === 'react' && environment === '构建时') return { id, at: 'hydrate', text: '先生成 HTML，浏览器有 JS 才能接上交互。' }
  if (id === 'stream' && environment === '浏览器') return { id, at: 'transport', text: '浏览器逐段接收同一次请求的回复。' }
  if (id === 'transport' && environment === '服务端') return { id, at: 'qwen', text: '在服务端调用千问，组织回复事件。' }
  if (isRelated(id)) return { id, ...related[id] }
  const step = sequence.find(item => item.id === id)!
  return { id, at: step.id, text: step.text }
}

const paths: Record<Phase, Tech['id'][]> = {
  publish: ['components', 'highlight', 'hydrate', 'assets', 'lazy', 'ci', 'react', 'anchors', 'tables'],
  read: ['cat', 'react', 'filters', 'compiler'],
  ask: ['bm25', 'qwen', 'stream', 'transport'],
}

export const comparisons = {
  hydrate: '对比预渲染',
  bm25: '对比文章检索',
  stream: '对比流式输出',
} as const
export type Comparison = keyof typeof comparisons
export function canCompare(id?: string): id is Comparison {
  return id === 'hydrate' || id === 'bm25' || id === 'stream'
}

type Action = 'blocked' | 'published' | 'liked' | 'restored' | 'resumed' | 'retry' | 'resent' | 'answered'
type Before = { fault: Fault; draft: Manuscript; likes: number[] }
type Run = {
  phase: Phase
  lab: boolean
  replay: number
  off?: Fault
  action?: Action
  title?: string
  before?: Before
  verified?: boolean
  reviewing?: boolean
  cursor?: number
  playing?: boolean
  manual?: boolean
  focus?: Focus
  completed?: boolean
  comparison?: Comparison
}

function position(focus: Focus, replay: number): Run {
  const cursor = sequence.findIndex(step => step.id === focus.at)
  return { phase: sequence[cursor].phase, lab: false, replay, cursor, focus, manual: true }
}

// Follow the actual cue: React also runs at build time, and SSE/AI SDK can
// be inspected from either end of the same request.
const faultTech = { build: 'hydrate', js: 'react', api: 'stream', model: 'qwen' } as const
const phaseTech = { publish: 'hydrate', read: 'react', ask: 'bm25' } as const
function connection(run: Run, off: Fault | undefined, cue: Cue | undefined) {
  const { phase, action } = run
  const port = run.comparison ? 'comparison' : phase === 'publish' ? 'build'
    : phase === 'read' || cue === 'transport' ? 'browser' : 'server'
  const affected = off ?? run.before?.fault
  const anchor = affected && faults.some(([id, , at]) => id === affected && at === phase)
    ? faultTech[affected] : phaseTech[phase]
  const idle = action === 'retry' || action === 'resumed'
  // An unavailable API stops before retrieval. With only the model off,
  // retrieval and the return trip still work.
  const tech = off === 'api' && phase === 'ask' ? 'stream' : run.focus?.id ?? cue ?? anchor
  return { tech, port, state: off && tech === faultTech[off] ? 'cut' : idle ? 'waiting' : 'live' }
}

export function useSiteFlow(draft: Manuscript) {
  const { key } = useLocation()
  const evidence = useEvidence(draft)
  const [evidenceEntry, remember] = useTrial('evidenceEntry', undefined)
  // Browser Back from a cited article should return to the matching comparison.
  const [run, set] = useState<Run>(() => evidenceEntry === key
    ? { ...position(locate('bm25'), 0), comparison: 'bm25' }
    : { phase: 'publish', lab: false, replay: 0 })
  const origin = useRef<Run | null>(null)
  const { phase, lab, replay, title, before, reviewing, cursor, playing } = run
  // The comparison has already shown a response. Only a new fault in the
  // capability lab waits for the reader to send a request.
  const bypass = phase === 'ask' && !lab && !evidence.model
  const off = reviewing ? before?.fault : bypass ? 'model' : run.off
  const action = reviewing ? 'blocked' : run.action
  const frame = cursor === undefined ? undefined : sequence[cursor]
  const focused = run.focus
  const active = focused?.id ?? frame?.id
  const wire = connection(run, off, frame?.id)
  const cue = focused ? { name: techs.find(item => item.id === focused.id)!.name, text: focused.text } : frame
  const caption = bypass && cue ? { name: cue.name, text: active === 'bm25'
    ? '找到' + evidence.source + '。千问已关闭，直接返回摘录。'
    : frame?.id === 'qwen' ? '已跳过模型，保留检索到的原文。'
    : active === 'transport' ? '在浏览器中把原文片段拼成一条消息。'
    : '千问已关闭，仍能逐段传回摘录。' } : cue
  const path = paths[phase]
  const strip = path.slice(0, phase === 'read' ? 3 : 4)
  if (active && active !== 'parse' && !strip.includes(active)) {
    // Show a related technology in the slot of its main step on narrow screens.
    const slot = strip.findIndex(id => id === frame?.id)
    strip[slot < 0 ? strip.length - 1 : slot] = active
  }
  const recommended: Fault = phase === 'read' || active === 'react' ? 'js' : phase === 'publish' ? 'build'
    : active === 'stream' || active === 'transport' ? 'api' : 'model'
  const ready = action === 'retry'
  const waiting = lab && (off === 'api' || off === 'model') && action !== 'blocked' && !frame
  const comparing = !!before && !run.off && !frame && (run.action === 'published' || run.action === 'resent' || run.action === 'liked')
  const busy = lab && !!frame
  const next = replay + 1

  function start(at: Phase) {
    set({ phase: at, lab: false, replay: next })
  }
  function seek(index: number, autoplay = false) {
    const step = sequence[index]
    if (!step) return set({ phase, lab: false, replay: next, completed: index >= sequence.length })
    set({ phase: step.phase, lab: false, replay: next, cursor: index, playing: autoplay, manual: !autoplay })
  }
  function pinpoint(id: Tech['id'], environment?: Runtime) {
    remember(undefined)
    set(position(locate(id, environment), next))
  }
  function compare(id: Comparison) {
    const step = id === active ? run : position(locate(id), next)
    remember(id === 'bm25' ? key : undefined)
    set({ ...step, comparison: id, playing: false, manual: true })
  }
  function leaveComparison() {
    remember(undefined)
    set({ ...run, comparison: undefined, replay: next })
  }
  function restoreModel() {
    evidence.setModel(true)
    set({ ...run, replay: next, playing: false, manual: true })
  }
  const first = sequence.findIndex(item => item.phase === phase)
  function play() {
    if (!frame) seek(run.completed ? 0 : first, true)
    else set({ ...run, playing: !playing, manual: false })
  }
  function advance() {
    if (cursor === undefined || !playing) return
    if (!lab) return seek(cursor + 1, true)
    const done = off === 'api' || off === 'model' && frame?.id === 'stream' || cursor === sequence.length - 1
    if (!done) return set({ ...run, cursor: cursor + 1 })
    set({ ...run, action: off ? 'blocked' : before ? 'resent' : 'answered',
      verified: !!off, cursor: undefined, playing: false })
  }
  function toggleLab(current: string) {
    if (lab) {
      const previous = origin.current
      origin.current = null
      return set(previous ? { ...previous, replay: next } : { phase, lab: false, replay: next })
    }
    origin.current = frame ? { ...run, playing: false, manual: true } : null
    if (frame) return select(recommended, current)
    set({ phase, lab: true, replay: next })
  }
  function select(fault: Fault, current: string) {
    const at = faults.find(([id]) => id === fault)![2]
    const fallback = current === '两只猫的新纪录' ? '谁的赞更多？' : '两只猫的新纪录'
    set({ phase: at, off: fault, lab: true, replay: next, title: title ?? (fault === 'build' ? fallback : undefined) })
  }
  function restore(draft: Manuscript, likes: number[]) {
    if (!off) return
    if (!evidence.model && (off === 'model' || off === 'api')) evidence.setModel(true)
    const snapshot = run.verified ? { fault: off, draft, likes } : undefined
    const action = off === 'build' ? 'resumed' : off === 'js' ? 'restored' : 'retry'
    set({ phase: off === 'build' ? 'publish' : off === 'js' ? 'read' : 'ask',
      action, lab, replay: next, title, before: snapshot })
  }
  function ask() {
    set({ phase: 'ask', lab, off: off ?? (evidence.model ? undefined : 'model'), replay: next, title, playing: true,
      before: before?.fault === 'model' || before?.fault === 'api' ? before : undefined,
      cursor: sequence.findIndex(item => item.phase === 'ask') })
  }
  function act(at: Phase, event: 'liked' | 'blocked' | 'published') {
    set({ ...run, phase: at, action: event, replay: next, verified: run.verified || event === 'blocked',
      title: event === 'published' ? undefined : title, before: event === 'liked' && before?.fault !== 'js' ? undefined : before })
  }
  function write(value: string) {
    set({ ...run, title: value, verified: false, action: off ? undefined : 'resumed' })
  }
  function finish() {
    set({ phase, lab, replay: next })
  }
  function review(previous: boolean) {
    set({ ...run, reviewing: previous })
  }
  function signal(id: Tech['id']) {
    if (!path.includes(id)) return
    if (off === 'model' && phase === 'ask' && id === 'qwen') return 'stopped'
    if (waiting || ready || action === 'resumed' || off === 'build' || phase === 'ask' && off === 'api') return 'idle'
    if (off === 'js' && id !== 'cat') return 'stopped'
    if (action === 'liked' && id === 'filters') return 'idle'
    if (frame) return active === id ? 'current' : 'standby'
    return 'live'
  }
  return { ...run, evidence, bypass, restoreModel, off, action, frame, caption, active, wire, strip, pinpoint, compare, leaveComparison, recommended, signal, busy, comparing, waiting, ready, start, play, advance,
    step: (direction: number) => seek(cursor === undefined ? first : cursor + direction), toggleLab, select, restore, ask, act, write, review, finish }
}

export type SiteRun = ReturnType<typeof useSiteFlow>
