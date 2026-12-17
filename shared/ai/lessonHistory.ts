import { agentExperiment, agentLabel } from './agentState.js'
import { sdkExperiment, scenarioLabel } from './sdkState.js'
import { streamExperiment } from './streamState.js'
import { z } from 'zod'

export const experimentSchema = z.strictObject({
  k: z.number().int().min(1).max(5),
  grouped: z.boolean(), omit: z.boolean(), wrong: z.boolean(), zero: z.boolean(),
})

const exchange = z.strictObject({
  path: z.string().max(60), node: z.string().max(40), title: z.string().max(80),
  technical: z.boolean(), location: z.string().max(240), experiment: z.union([experimentSchema, streamExperiment, sdkExperiment, agentExperiment]),
  question: z.string().min(1).max(600), answer: z.string().min(1).max(16000),
})
export type Exchange = z.infer<typeof exchange>
export type LessonExperiment = Exchange['experiment']
export function experimentLabel(e: LessonExperiment, path: string) {
  if ('run' in e) return agentLabel(e, path)
  if ('protocol' in e) return scenarioLabel(e, path)
  if ('k' in e) return 'K=' + e.k
  if (path === '追问怎么记住') return '会话 ' + e.session + ' · 请求 ' + e.turn
  if (path === '体验怎么衡量') return e.buffered ? '整段转发' : '逐段转发'
  return e.end === 'stop' ? '已停止' : e.end === 'broken' ? '断流' : '回放 ' + (e.tick + 1)
}
export type LessonPosition = Omit<Exchange, 'question' | 'answer'>
export const recordSchema = z.strictObject({
  turn: exchange.extend({ round: z.number().int().positive() }),
  mac: z.string().regex(/^[\w-]{43}$/),
})
export type LessonRecord = z.infer<typeof recordSchema>
const recentCount = 3
const summaryCount = 6
export const recallSchema = z.strictObject({
  recent: z.array(recordSchema).max(recentCount),
  older: z.array(recordSchema).max(summaryCount),
})
export type Recall = z.infer<typeof recallSchema>

function keywords(text: string) {
  const keys = new Set<string>(text.toLowerCase().match(/[a-z_$][\w$]*|\d+(?:\.\d+)?/g) ?? [])
  for (const m of text.matchAll(/(?=(\p{Script=Han}{2}))/gu)) if (m[1]) keys.add(m[1])
  return keys
}

function relevance(keys: Set<string>, text: string) {
  const lower = text.toLowerCase()
  let score = 0
  for (const key of keys) if (lower.includes(key)) score += /^[a-z_$]/.test(key) ? 5 : 1
  return score
}

// Prefer verbatim evidence, including names and numbers late in a long explanation.
export function excerpt(text: string, query: string, length: number) {
  if (text.length <= length) return text
  const keys = keywords(query)
  const chunks = text.match(/[^。！？\n]+[。！？\n]?/gu) ?? [text]
  let best = chunks[0] ?? text
  let top = 0
  for (const chunk of chunks) {
    const score = relevance(keys, chunk)
    if (score > top) { best = chunk; top = score }
  }
  let at = text.indexOf(best)
  if (best.length > length && top) {
    const lower = best.toLowerCase()
    const offsets = [...keys].map(key => lower.indexOf(key)).filter(i => i >= 0)
    at += Math.max(0, Math.min(...offsets) - Math.floor(length / 4))
  }
  if (/[\uDC00-\uDFFF]/.test(text.charAt(at))) at--
  const passage = Array.from(text.slice(at, at + length * 2)).slice(0, length - 2).join('')
  return (at ? '…' : '') + passage + (text.length > at + passage.length ? '…' : '')
}

function referencedRound(query: string) {
  const label = query.match(/第\s*(\d+|[零一二三四五六七八九十百]+)\s*(?:轮|次|个问题)/)?.[1]
  if (!label) return /最早|最初|一开始/.test(query) ? 1 : undefined
  if (/^\d+$/.test(label)) return Number(label)
  const parts = /^(?:([一二])百零?)?(?:([一二三四五六七八九]?)十)?([一二三四五六七八九])?$/.exec(label)
  if (!parts) return
  const digit = (value?: string) => value ? '零一二三四五六七八九'.indexOf(value) : 0
  return digit(parts[1]) * 100 + (parts[2] === '' ? 1 : digit(parts[2])) * 10 + digit(parts[3])
}

// Search the entire local archive. Only the shortlisted signed originals cross the network.
export function selectRecall(records: LessonRecord[], query: string, node: string): Recall {
  const keys = keywords(query)
  const target = referencedRound(query)
  const overview = /回顾|复习|学过|学到|总结|进度|梳理/.test(query)
  // A distinctive name or identifier should outweigh repeated course vocabulary.
  const frequency = new Map<string, number>()
  const candidates = records.slice(0, -recentCount).map(record => {
    const t = record.turn
    const text = [t.title, t.location, t.question, t.answer].join(' ').toLowerCase()
    const matches = [...keys].filter(key => text.includes(key))
    for (const key of matches) frequency.set(key, (frequency.get(key) ?? 0) + 1)
    return { record, matches }
  })
  const ranked = candidates.map(({ record, matches }) => {
    const t = record.turn
    const match = matches.reduce((sum, key) => {
      const idf = Math.log2((candidates.length + 1) / (frequency.get(key) ?? 1))
      return sum + idf * (/^[a-z_$]/.test(key) ? 2 : 1)
    }, 0)
    const pinned = /记住|学习目标|我的目标|我想学|我的项目|我习惯|我偏好/.test(t.question)
    const score = (target === t.round ? 1_000_000 : 0) + match * 4 + (pinned ? 12 : 0)
      + (t.round === 1 ? 3 : 0) + (t.node === node ? 1 : 0)
    return { record, score }
  }).sort((a, b) => b.score - a.score || b.record.turn.round - a.record.turn.round)
  // Keep a mix of topics when reviewing the course.
  const nodes = new Set<string>()
  const seen = new Set<string>()
  const primary = ranked.filter(({ record: { turn }, score }) => {
    if (score === 0 && !overview) return false
    if (nodes.has(turn.node) && (overview || score < 4)) return false
    const detail = JSON.stringify([turn.location, turn.experiment, turn.question, turn.answer])
    if (seen.has(detail)) return false
    seen.add(detail)
    nodes.add(turn.node)
    return true
  })
  const result: Recall = { recent: [], older: [] }
  const encoder = new TextEncoder()
  let remaining = 96000
  function take(record: LessonRecord, list: LessonRecord[]) {
    const size = encoder.encode(JSON.stringify(record)).length
    if (size > remaining) return
    remaining -= size
    list.push(record)
  }
  for (const record of records.slice(-recentCount).reverse()) take(record, result.recent)
  result.recent.reverse()
  for (const { record } of primary) {
    if (result.older.length >= summaryCount) break
    take(record, result.older)
  }
  return result
}
