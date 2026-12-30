import { z } from 'zod'
import { albumPair, compareLikes, counterPair, switchMode } from './likeReview.js'
import { verifications, type Verification } from './activities.js'
import { agentExperiment } from './agentState.js'
import { probe } from './agentLab.js'
import { experimentSchema } from './lessonHistory.js'
import { replay } from './ragLab.js'

export const reviewPath = '/api/experiments/ask'
const library = experimentSchema.pick({ k: true, zero: true, omit: true }).extend({ k: experimentSchema.shape.k.max(2) })
const timeout = agentExperiment.pick({ cancel: true })
const pair = z.discriminatedUnion('id', [
  counterPair, albumPair,
  z.strictObject({ id: z.literal('library'), before: library, current: library }),
  z.strictObject({ id: z.literal('timeout'), before: timeout, current: timeout }),
])
export type Comparison = z.infer<typeof pair>
export const reviewRequest = z.strictObject({
  revision: z.int().positive(), version: z.string().min(1).max(128),
  originalQuestion: z.string().trim().min(1).max(2000).optional(), question: z.string().trim().min(1).max(600),
  comparison: pair,
}).refine(({ comparison, originalQuestion }) => 'events' in comparison ? originalQuestion === undefined : !!originalQuestion)
export type ReviewRequest = z.infer<typeof reviewRequest>

export const adviceSchema = z.strictObject({
  change: z.enum(['zero', 'k', 'omit', 'cancel', 'counterMode', 'strategy']),
  hint: z.string().trim().min(1).max(240),
})
export type Change = z.infer<typeof adviceSchema>['change']
export const reviewResponse = z.strictObject({
  source: z.enum(['model', 'local']), revision: z.int().positive(), version: z.string(),
  id: z.enum(['library', 'timeout', 'counter', 'album']), before: z.string(), current: z.string(), explanation: z.string(), advice: adviceSchema,
})
export type ReviewResponse = z.infer<typeof reviewResponse>

export function initialComparison(target: Verification): Comparison {
  if (target.id === 'counter') return { id: target.id, before: target.initial.mode, current: target.initial.mode, events: [...target.initial.events] }
  if (target.id === 'album') return { id: target.id, before: target.initial.mode, current: target.initial.mode, events: [...target.initial.events] }
  if (target.id === 'library') return { id: target.id, current: target.initial, before: target.initial }
  return { id: target.id, current: target.initial, before: target.initial }
}

export function fromStart(pair: Comparison): Comparison {
  if ('events' in pair) return pair
  if (pair.id === 'library') return { ...pair, before: verifications.library.initial }
  return { ...pair, before: verifications.timeout.initial }
}

// The only possible operation is a toggle of one registered control. There is no arbitrary patch.
export function advance(pair: Comparison, key: Change): Comparison {
  if ('events' in pair) return key === (pair.id === 'counter' ? 'counterMode' : 'strategy') ? switchMode(pair) : pair
  if (pair.id === 'timeout') {
    if (key !== 'cancel') return pair
    return { id: pair.id, before: pair.current, current: { cancel: !pair.current.cancel } }
  }
  if (key === 'cancel' || key === 'counterMode' || key === 'strategy') return pair
  const before = pair.current
  const current = key === 'k' ? { ...before, k: before.k === 1 ? 2 : 1 } : { ...before, [key]: !before[key] }
  return { id: pair.id, before, current }
}

export const outcomes = {
  library: ['引用支持回答', '找不到编号 1', '引用指向别的资料', '缺少周日资料'],
  timeout: ['允许继续', '不可继续'],
} as const

function inspectLibrary(params: z.infer<typeof library>) {
  const { hits, cited, covered, supported } = replay({ ...verifications.library.fixed, ...params })
  const keys = hits.map(hit => hit.n).join('、')
  const result = !covered ? 3 : !cited ? 1 : supported ? 0 : 2
  const reason = !covered ? '候选中没有周日原文。仅调整编号不能补回缺失的证据。'
    : !cited ? '周日原文仍在，候选只有编号 0。回答仍引用 [1]，因此找不到对应资料。'
      : supported ? '[1] 指向周日 9:00–17:00，支持周日 17:00 闭馆。'
        : '周日原文仍在，但 [1] 指向周六。引用能打开，内容却不支持周日的结论。'
  return { result: outcomes.library[result], detail: '编号 ' + keys + ' · ' + outcomes.library[result], reason }
}

function inspectTimeout(params: z.infer<typeof timeout>) {
  const r = probe({ ...verifications.timeout.fixed, ...params })
  const result = outcomes.timeout[r.canContinue ? 0 : 1]
  return { result, detail: r.result + ' · ' + r.elapsed + ' ms · ' + result,
    reason: r.canContinue ? '300 ms 到达单个工具的超时上限，任务仍有效，允许继续。'
      : '100 ms 时用户先取消了整个任务，早于 300 ms 的工具超时。任务到此终止，不可继续。' }
}

type Field = { key: Change; name: string; before: string; current: string; next: string }

export function compare(pair: Comparison) {
  if ('events' in pair) return compareLikes(pair)
  const fields: Field[] = []
  function toggle(key: Change, name: string, before: boolean, current: boolean, off: string, on: string) {
    fields.push({ key, name, before: before ? on : off, current: current ? on : off, next: current ? off : on })
  }
  if (pair.id === 'library') {
    toggle('k', 'K', pair.before.k === 1, pair.current.k === 1, '2', '1')
    toggle('zero', '编号起点', pair.before.zero, pair.current.zero, '1', '0')
    toggle('omit', '周日资料', pair.before.omit, pair.current.omit, '保留', '移除')
  } else toggle('cancel', '100 ms 用户取消', pair.before.cancel, pair.current.cancel, '关闭', '开启')
  const changed = fields.filter(f => f.before !== f.current)
  const fixed = fields.filter(f => f.before === f.current).map(f => f.name + ' ' + f.current)
  fixed.push(pair.id === 'library' ? '按天分段，回答「周日 17:00 闭馆 [1]」' : '工具耗时 2 秒，超时 300 ms')
  const before = pair.id === 'library' ? inspectLibrary(pair.before) : inspectTimeout(pair.before)
  const current = pair.id === 'library' ? inspectLibrary(pair.current) : inspectTimeout(pair.current)
  const multiple = changed.length > 1
  const explanation = (multiple ? '多项同时变化，不能单独归因。先恢复其中一项再对照。' : '') + current.reason
  const choices = multiple ? changed : fields
  // Keep the evidence set fixed when repairing a missing citation. Restore absent evidence first.
  const preferred: Change = pair.id === 'timeout' ? 'cancel' : pair.current.omit ? 'omit' : 'zero'
  const actionable = !multiple && pair.id === 'library' && (pair.current.omit || (pair.current.zero && pair.current.k === 1))
    ? choices.filter(f => f.key === preferred) : choices
  const options = actionable.map(f => ({ change: f.key, label: f.name + ' ' + f.current + ' → ' + f.next }))
  const suggested = options.find(o => o.change === preferred) ?? options[0]!
  return {
    changes: changed.map(f => f.name + ' ' + f.before + ' → ' + f.current),
    fixed, before: before.detail, current: current.detail, result: current.result, explanation,
    options, suggested,
  }
}

export type ReviewFacts = ReturnType<typeof compare>

export function localReview(pair: Comparison, version: string, facts = compare(pair)): ReviewResponse {
  const { before, current, explanation, suggested } = facts
  return { source: 'local', revision: verifications[pair.id].revision, id: pair.id, version,
    before, current, explanation, advice: { change: suggested.change,
      hint: 'events' in pair ? '保持点赞顺序不变，先猜换一种写法会显示多少赞。' : '保持其余条件不变，只改下方这一项。' } }
}
