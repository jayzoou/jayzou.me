import { publicEdition } from '../edition'
import { learningScope } from '../../../shared/ai/learningScopes'
import { personal, request } from './api'
import { definition, relation } from './links'
import type { Row } from './store'

export const dayKey = (n: number) => 'Day' + String(n).padStart(2, '0')
export function planKey(label: string) {
  if (typeof label !== 'string') return
  const match = /^(Day|S)\s*0?([1-9]\d?)(?:\s+[^\d\s].*)?$/i.exec(label.trim())
  if (!match) return
  const n = Number(match[2])
  if (match[1].toLowerCase() === 'day') return n <= 84 ? dayKey(n) : undefined
  return n <= 30 ? 'S' + String(n).padStart(2, '0') : undefined
}
export function documentKey(name: string) {
  return planKey(name.split('/').pop()?.match(/^(Day\d{1,2})-详细学习方案\.md$/i)?.[1] ?? '')
}
export const boardPath = (key = 'all') => '/practice/?plan=' + encodeURIComponent(key)

type Sprint = { id: string; date: string; title: string; days: string[]; review?: string; prompts?: string }
export type Library = { sprints: Sprint[]; files: Map<string, string>; notes: string[] }
const empty = (): Library => ({ sprints: [], files: new Map(), notes: [] })

// Only the timetable header rows define membership. A link in a recap or
// checklist never reassigns a lesson. Ignore answer and evidence columns.
function table(text: string) {
  return text.split(/\r?\n/).filter(line => /^\|\s*\[S\d+\]/i.test(line))
    .map(line => line.split('|').slice(1, -1).map(cell => cell.trim()))
}
export function timetable(source: string, review: string): Library {
  const data = empty()
  const seen = new Set<string>()
  const reviews = table(review)
  for (const cells of table(source)) {
    const [link, date, material, title] = cells
    const id = link.match(/^\[(S\d{2})\]\(#s\d{2}\)$/i)?.[1].toUpperCase()
    const days = [...(material ?? '').matchAll(/\[Day\s*(\d+)\]\(\.\.\/Day(\d+)-详细学习方案\.md\)/gi)]
      .map(([, label, file]) => Number(label) === Number(file) && planKey('Day' + file))
    if (!id || !planKey(id) || link.toUpperCase() !== '[' + id + '](#' + id + ')' || seen.has(id) ||
        !date || !title || cells.length !== 5 || !days.length || days.length !== material.split('、').length ||
        days.some(day => !day || seen.has(day)) || new Set(days).size !== days.length) {
      data.notes.push('执行表有重复或无法核对的对应关系，暂停按冲刺日匹配。仍可按 Day 查看。')
      data.sprints = []
      return data
    }
    const keys = days.filter((day): day is string => !!day)
    seen.add(id)
    keys.forEach(day => seen.add(day))
    const entries = reviews.filter(([key]) => key.toUpperCase().startsWith('[' + id + ']'))
    const [ref, prompts, dates] = entries[0] ?? []
    const valid = entries.length === 1 && entries[0].length === 5 && ref.toUpperCase().endsWith('#' + id + ')')
      && /^\d{1,2}\/\d{1,2}(、\d{1,2}\/\d{1,2})*$/.test(dates)
    data.sprints.push({ id, title, date, days: keys, ...(valid ? { review: dates, prompts } : {}) })
  }
  if (!data.sprints.length) data.notes.push('没有可核对的冲刺执行表。')
  else if (data.sprints.some(s => !s.review)) data.notes.push('部分复习表条目缺失或无法唯一核对，已隐藏对应参考日期。')
  return data
}

export async function loadLibrary(): Promise<Library> {
  if (publicEdition || !personal()) return empty()
  const { names } = await request<{ names: string[] }>('/api/plans')
  const tables = names.filter(n => /(^|\/)\d+天加速学习执行表\.md$/.test(n))
  const read = async (file: string) => (await request<{ document: string }>('/api/plans?file=' + encodeURIComponent(file))).document
  let data = empty()
  if (tables.length === 1) {
    const review = tables[0].replace(/[^/]+$/, '面试题积累与复习计划.md')
    data = timetable(await read(tables[0]), names.includes(review) ? await read(review).catch(() => '') : '')
  } else data.notes.push('未找到唯一的冲刺执行表，可按 Day 查看题库。')
  const seen = new Set<string>()
  for (const name of names) {
    const day = documentKey(name)
    if (!day) continue
    if (seen.has(day)) {
      data.files.delete(day)
      data.notes.push(day + ' 有多份原文，请在项目实作中自行选择。')
    } else data.files.set(day, name)
    seen.add(day)
  }
  return data
}

// Revisit an existing exercise for one specific check, never clone or reschedule it.
const revisit = new Map<string, string[]>([
  ['Day44', ['rag-rewrite-scope']],
  ['Day45', ['rag-citation-version']],
  ['Day46', ['rag-first-failure']],
  ['Day47', ['rag-citation-version']],
  ['Day53', ['agent-resume-gate']],
  ['Day57', ['agent-source-claim']],
  ['Day60', ['agent-host-boundary']],
  ['Day61', ['agent-host-boundary']],
  ['Day64', ['agent-source-claim']],
  ['Day66', ['llm-review-control']],
  ['Day67', ['llm-resume-proof']],
  ['Day69', ['rag-draft-scope']],
  ['Day81', ['decoder-next-position', 'prefill-prefix-control']],
])
export function planned(q: Row) {
  const seed = definition(q)
  const { effective, preferred } = relation(q)
  const key = planKey(q.day)
  const standard = seed && effective && effective === preferred &&
    (q.version === undefined || q.version === seed.version) ? seed.contentId : undefined
  const scope = standard ? learningScope(standard) : undefined
  const extra = standard && seed && key === planKey(seed.day) && q.subjectId === 'frontend-ai'
    ? [...revisit].filter(([, ids]) => ids.includes(standard)).map(([day]) => day) : []
  return { q, key, effective, scope, extra }
}
