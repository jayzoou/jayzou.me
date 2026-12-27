import { publicEdition, local as browserData } from '../edition'
import { normalize } from './duplicate'
import { definition, isLegacy } from './links'
import { personal, remember, request } from './api'
import bank from './bank.json' with { type: 'json' }

export type Mode = 'hint' | 'check' | 'explain'
export type Verdict = 'correct' | 'partial' | 'incorrect'
export type Feedback = {
  text: string
  source: string
  version?: number
  checkedAnswer?: string
  verdict?: Verdict
  createdAt?: number
  prompt?: string
  helped?: boolean
  turns?: { question: string; text: string }[]
}
export type Assistant = { checkHistory?: Feedback[] } & Partial<Record<Mode, Feedback>>
export type Row = {
  retired?: boolean
  browserOnly?: boolean
  revision?: string
  source?: string
  id: string
  title: string
  day: string
  topic: string
  subjectId: string
  contentId?: string
  customUnit?: boolean
  unit?: string
  area?: string
  reviewAt: number | null
  version?: number
  favorite?: boolean
  stage?: string
  sessionAt?: number
  lastPractice?: number
  lastReview?: number
  nextVariant?: boolean
  pending?: boolean
  answered?: boolean
  weak?: boolean
  verdict?: Verdict
}
export type Question = Row & {
  detail: string
  answer: string
  source: string
  assistant: Assistant
  feedbackRevision?: string
  revision: string
  reference?: string
  hint?: string
  checks?: string[]
  variant?: string
  target?: { issue: string; basis: string; createdAt: number; resolved?: boolean }
  note?: string
  evidence?: string
  schedule?: string
  started?: number
  versions?: { definition: { title: string; version: number }; answer: string; assistant: Assistant }[]
  savedAnswers?: { answer: string; createdAt: number; title: string }[]
}
type Trial = { recordId?: string; answer: string; prompt?: string; helped?: boolean; proof?: string }
export type Attempt = Trial & {
  eventId?: string
  createdAt: number
  needsPractice?: boolean
  kind?: 'blind' | 'due' | 'early'
  variant?: boolean
  version?: number
  nextAt?: number | null
}
export const variantFor = (q: Question) => (q.nextVariant === false ? '' : q.variant?.trim() || '')
export const moment = (time: number) =>
  new Date(time).toLocaleString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
export const labelHelp = (v?: boolean) => (v === undefined ? '未记录提示使用情况' : v ? '看过提示或对照' : '未看提示')
export const matchesCheck = (q: Question, a: Feedback, answer: string, prompt: string) =>
  a.checkedAnswer === answer && (a.version ?? 1) === (q.version ?? 1) && (a.prompt ?? q.title) === prompt

export type Entry = { question: Question; attempts: Attempt[] }
export type Index = { retired?: string[]; questions: Row[]; subjects: { id: string; name: string }[]; aiMode: 'live' | 'mock' | 'static' }
export const areas = ['LLM', 'RAG', 'Agent 与 MCP', '前端']
export const verdicts = { correct: '完全正确', partial: '基本正确', incorrect: '错误' }
export const due = (q: Row) => q.reviewAt !== null && q.reviewAt <= Date.now()
export const weak = (q: Row) => q.weak || q.verdict === 'partial' || q.verdict === 'incorrect' || q.stage === '待追问'
export const day = (ms: number) => new Date(ms).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })
const key = (id: string) => 'jay.practice.v1.' + id
const seed = (id: string) => bank.find((q) => q.id === id)
function local(id: string): Entry {
  const item = seed(id)
  if (!item) throw Error('这道题仅在个人服务中可用。')
  const raw = browserData.getItem(key(id))
  if (raw === null) return {
    question: { ...item, subjectId: 'frontend-ai', answer: '', assistant: {}, revision: '0', reviewAt: null },
    attempts: [],
  }
  const entry: Entry = JSON.parse(raw)
  const q = entry?.question
  if (q?.id !== id || (q.contentId !== undefined && q.contentId !== item.contentId) ||
      typeof q.answer !== 'string' || typeof q.revision !== 'string' || !Array.isArray(entry.attempts))
    throw Error('浏览器题目与原记录不一致，已停止写入。请先备份。')
  // Static keys are reserved for bank items. Early browser copies predate contentId.
  q.contentId ??= item.contentId
  return entry
}
export function offline(initial = false): Index {
  return {
    subjects: [{ id: 'frontend-ai', name: '前端转 AI' }],
    aiMode: 'static',
    questions: bank.map((item) => {
      if (initial) return { ...item, subjectId: 'frontend-ai', reviewAt: null }
      const { question } = local(item.id)
      return { ...question, answered: !!question.answer.trim() || Boolean(question.lastPractice) }
    }),
  }
}
// A definition supplies missing teaching material only. Never substitute a different record's
// ID, revision, relation or answer, even when a private question has the same title.
function enrich<T extends Row>(q: T): T {
  const item = definition(q)
  if (!item || (q.version !== undefined && item.version !== q.version)) return q
  return { ...item, ...q, unit: q.unit }
}
export function withCatalog(index: Index): Index {
  const questions = index.questions.map(enrich)
  const claimed = new Set(index.retired)
  const ids = new Set<string>()
  const titles = new Set<string>()
  for (const q of questions) {
    const content = q.contentId ?? definition(q)?.contentId
    if (ids.has(q.id) || (content && claimed.has(content)))
      throw Error('题库标识冲突，已暂停练习。请先备份并核对重复记录。')
    ids.add(q.id)
    titles.add(normalize(q.title))
    if (content) claimed.add(content)
  }
  for (const item of bank) {
    if (isLegacy(item.id) || claimed.has(item.contentId) || ids.has(item.id) || titles.has(normalize(item.title))) continue
    const exercise = local(item.id).question
    questions.push({ ...exercise, browserOnly: true, answered: !!exercise.answer.trim() || !!exercise.lastPractice })
  }
  return { ...index, questions }
}
export const getIndex = async () => !publicEdition && personal() ? withCatalog(await request<Index>('/api/practice')) : offline()
export async function getEntry(id: string, remote: boolean): Promise<Entry> {
  if (publicEdition || !remote) return local(id)
  const entry = await request<Entry>('/api/practice/' + id)
  if (entry.question.id !== id || entry.question.retired) throw Error('题目标识不符或已停用，请刷新题库核对。')
  return { ...entry, question: enrich(entry.question) }
}
export type Action =
  | { action: 'save'; answer: string; schedule?: string }
  | { action: 'schedule'; schedule: string }
  | { action: 'star'; favorite: boolean }
  | { action: 'note'; checks: string[]; variant: string; note: string; evidence: string; stage: string }
  | { action: 'rename'; title: string }
  | { action: 'area'; area: string }
  | ({ action: 'record' } & Trial)
  | ({ action: 'review'; needsPractice: boolean; promote?: boolean } & Trial)
  | { action: 'target'; prompt: string; issue: string; basis: string }
  | { action: 'link'; unit: string | null }
export async function commit(q: Question, c: Action, remote: boolean): Promise<Entry> {
  if (!publicEdition && remote) {
    const entry = await request<Entry>('/api/practice/' + q.id, 'POST', { ...c, revision: q.revision })
    return { ...entry, question: enrich(entry.question) }
  }
  const write = () => commitLocal(q, c)
  return navigator.locks ? navigator.locks.request(key(q.id), write) : write()
}
function commitLocal(q: Question, c: Action): Entry {
  const entry = local(q.id)
  const x = entry.question
  if (x.revision !== q.revision) throw Error('另一个窗口已更新。请刷新再对照草稿。')
  const now = Date.now(),
    duration = 86400000
  function replaceAnswer(answer: string) {
    if (x.answer && x.answer !== answer)
      (x.savedAnswers ??= []).push({ answer: x.answer, createdAt: now, title: x.title })
    x.answer = answer
  }
  if (c.action === 'review' || c.action === 'record') {
    const review = c.action === 'review'
    const isDue = review && due(x)
    const variant = review && variantFor(x)
    x.lastPractice = now
    const trial: Attempt = {
      createdAt: now,
      kind: review ? (isDue ? 'due' : 'early') : 'blind',
      version: x.version ?? 1,
      prompt: variant || x.title,
      variant: Boolean(variant),
      answer: c.answer.trim(),
      proof: c.proof,
      eventId: crypto.randomUUID(),
      helped: Boolean(c.helped),
    }
    if (review) {
      trial.needsPractice = c.needsPractice
      if (c.promote) replaceAnswer(c.answer.trim())
      if (isDue) {
        x.lastReview = now
        x.weak = c.needsPractice || Boolean(c.helped)
        x.nextVariant = !variant
        if (x.target) x.target.resolved = !x.weak
        x.reviewAt = x.weak
          ? now + duration
          : x.schedule === 'sprint'
            ? ([1, 3, 7].map((n) => (x.started ?? now) + n * duration).find((t) => t > now) ?? null)
            : now + 3 * duration
        trial.nextAt = x.reviewAt
      }
    }
    entry.attempts.unshift(trial)
  } else if (c.action === 'target') {
    x.target = { issue: c.issue, basis: c.basis, createdAt: now }
    x.weak = true
    x.variant = c.prompt
    x.nextVariant = true
    if (x.reviewAt == null) {
      x.schedule = 'regular'
      x.started = now
    }
    x.reviewAt = x.reviewAt && x.reviewAt > now ? Math.min(x.reviewAt, now + duration) : now + duration
  } else if (c.action === 'link') {
    x.customUnit = c.unit !== null
    x.unit = c.unit ?? definition(x)?.unit
  } else if (c.action === 'save' || c.action === 'schedule') {
    if (c.action === 'save') replaceAnswer(c.answer)
    if (c.schedule && x.reviewAt === null) {
      x.reviewAt = now + duration
      x.started = now
      x.schedule = c.schedule
    }
  } else if (c.action === 'note') {
    x.note = c.note
    x.evidence = c.evidence
    x.stage = c.stage
    x.checks = c.checks
    if (c.variant.trim() !== x.variant) {
      x.variant = c.variant.trim()
      x.nextVariant = true
    }
  } else if (c.action === 'star') x.favorite = c.favorite
  else if (c.action === 'area') x.area = c.area
  else x.title = c.title
  x.revision = crypto.randomUUID()
  if (!remember(key(x.id), entry)) throw Error('浏览器存储不可用，请先复制草稿。')
  return entry
}
