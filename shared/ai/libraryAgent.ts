import { advance, type Change, type Comparison } from './experimentReview.js'
import { replay } from './ragLab.js'
import { verifications } from './activities.js'

export type Library = Extract<Comparison, { id: 'library' }>['current']
type Control = 'zero' | 'omit'
export const verificationLimits = { steps: 2, milliseconds: 120000, calls: 0, microCny: 0 } as const

export function observeLibrary(input: Library) {
  const { covered, cited, supported, hits } = replay({ ...input, ...verifications.library.fixed })
  const reference = cited ? '[1] 指向' + (cited.content.startsWith('借书证') ? '借书证' : cited.content.slice(0, 2)) : '没有编号 [1]'
  const summary = (covered ? '有周日原文' : '缺周日原文') + '，' + reference + (supported ? '，时间相符' : '，不能支持回答')
  return { covered, cited: !!cited, supported, summary, hits }
}
type Observation = ReturnType<typeof observeLibrary>
const changes = { omit: '恢复周日资料', zero: '改为从 1 编号' }
type Proposal = {
  task: string; step: number; revision: number; version: number; before: Library
  change: Control; source: '本地规则' | '已有模型建议'
}
type Receipt = Proposal & { after: Library; observation: Observation }
export type Trial = {
  task: string; revision: number; expires: number; copy: Library; receipts: Receipt[]
  pending?: Proposal; stop?: string
}
function propose(state: Trial, suggestion?: Change): Trial {
  const { copy, receipts, task, revision } = state
  const facts = receipts.at(-1)?.observation ?? observeLibrary(copy)
  if (facts.supported) return { ...state, stop: '原文已支持回答，停止验证。' }
  if (receipts.length >= verificationLimits.steps) return { ...state, stop: '已达到两步上限。' }
  // A missing number is observable even when the Sunday row is also absent.
  const change = suggestion ?? (!facts.cited || facts.covered ? 'zero' : 'omit')
  if ((change !== 'omit' && change !== 'zero') || !copy[change])
    return { ...state, stop: '建议不在可修复范围内，未修改副本。' }
  return { ...state, pending: { task, step: receipts.length + 1, revision, version: verifications.library.revision,
    before: { ...copy }, change, source: suggestion ? '已有模型建议' : '本地规则' } }
}

export function startTrial(input: Library, task: string, revision: number, now: number, suggestion?: Change): Trial {
  const trial = { task, revision, expires: now + verificationLimits.milliseconds, copy: { ...input }, receipts: [] }
  if (input.k !== 1 && input.k !== 2) return stopTrial(trial, '候选数量超出实验范围。')
  return propose(trial, suggestion)
}
export function stopTrial(state: Trial, stop: string): Trial {
  return state.stop ? state : { ...state, pending: undefined, stop }
}
function same(a: Library, b: Library) {
  return a.k === b.k && a.omit === b.omit && a.zero === b.zero
}
export function confirmTrial(state: Trial, proposal: Proposal, now: number): Trial {
  const { pending, copy } = state
  if (!pending || state.stop) return state
  if (now >= state.expires) return stopTrial(state, '验证超时，请重新开始。')
  if (state.receipts.length >= verificationLimits.steps) return stopTrial(state, '已达到两步上限。')
  if (proposal.task !== state.task || proposal.step !== state.receipts.length + 1 ||
    proposal.source !== pending.source || proposal.revision !== state.revision || proposal.version !== verifications.library.revision ||
    !same(proposal.before, copy) || pending.change !== proposal.change ||
    (proposal.change !== 'omit' && proposal.change !== 'zero') || !copy[proposal.change])
    return stopTrial(state, '步骤过期或重复，未继续执行。')

  const next = advance({ id: 'library', before: copy, current: copy }, pending.change)
  if (next.id !== 'library') return stopTrial(state, '实验不匹配。')
  const after = next.current
  const observation = observeLibrary(after)
  const receipt = { ...pending, after, observation }
  const updated = { ...state, pending: undefined, copy: after, revision: state.revision + 1, receipts: [...state.receipts, receipt] }
  // Only a change in the numbered evidence can support a new inference here.
  if (sameEvidence(observeLibrary(copy), observation)) return stopTrial(updated, '没有新信息，停止验证。')
  return propose(updated)
}
export function sameEvidence(a: Observation, b: Observation) {
  return a.hits.length === b.hits.length && a.hits.every((hit, i) =>
    hit.n === b.hits[i]?.n && hit.content === b.hits[i]?.content)
}
export function describeStep(proposal: Proposal) {
  return changes[proposal.change] + (proposal.change === 'omit' ? '，保持编号和 K 不变' : '，保持资料和 K 不变')
}
