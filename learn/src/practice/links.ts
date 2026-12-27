import { projectPathFor } from '../../../shared/ai/learningLinks'
import { lessons, lessonAt, type LessonEntry } from '../course'
import { foundationQuestions } from '../foundation'
import { diagnosis, projectLink, ragId } from '../rag'
import { retrievalQuestions, labPath } from '../retrievalPaths'
import bank from './bank.json' with { type: 'json' }

type Source = {
  id: string
  contentId?: string
  unit?: string
  customUnit?: boolean
  subjectId?: string
}
type Target = { lesson: LessonEntry; path: string; tasks: string[]; action?: string }
const byContent = new Map(bank.map(item => [item.contentId, item]))
const original = new Set(['day1-headers', 'day1-messages', 'day1-usage', 'day1-finish', 'day1-history'])
export const isLegacy = (id: string) => original.has(id)
export function definition(q: Source) {
  if (q.subjectId && q.subjectId !== 'frontend-ai') return
  return byContent.get(q.contentId ?? (isLegacy(q.id) ? q.id : ''))
}

// Only the first two courses used unqualified IDs. python-lab/stream is a different lesson.
export const unitValue = (lesson: LessonEntry) => lesson.renderer === 'project' ? lesson.id : lesson.uid
export const resolveUnit = (unit?: string) => lessons.find(l => l.uid === unit || unitValue(l) === unit)
export const normalizeUnit = (unit: string) => {
  const lesson = resolveUnit(unit)
  return lesson ? unitValue(lesson) : unit
}
function target(lesson: LessonEntry, path = lesson.path, lab?: string, action?: string): Target {
  const task = lab && new URL(lab, 'https://learn.invalid').searchParams.get('lesson')
  if (lab && (!task || !lesson.taskIds.includes(task))) throw Error('实作与课节不匹配 ' + lab)
  return { lesson, path, tasks: task ? [task] : lesson.taskIds, action }
}
const publicLinks = new Map<string, Target>()
for (const [id, item] of Object.entries({ ...foundationQuestions, ...retrievalQuestions })) {
  const lesson = lessonAt(item.path.split('#')[0])
  if (!lesson || !byContent.has(id)) throw Error('缺少课节或公开题 ' + id)
  publicLinks.set(id, 'lab' in item ? target(lesson, item.path, item.lab, item.action)
    : target(lesson, item.path, labPath, '动手写融合与回退'))
}
for (const item of bank) {
  const lesson = resolveUnit(item.unit)
  if (!lesson) continue
  publicLinks.set(item.contentId, item.contentId === ragId ? target(lesson, diagnosis, projectLink)
    : target(lesson, lesson.path + '#preview', projectPathFor(lesson.id)))
}

export function relation(q: Source) {
  const seed = definition(q)
  const preferred = seed && publicLinks.get(seed.contentId)
  // Older browser records have no customUnit flag. An empty string is an explicit opt-out.
  const custom = q.customUnit ?? (q.unit !== undefined && q.unit !== seed?.unit)
  const manual = custom && resolveUnit(q.unit)
  const effective = !custom || (manual && manual.uid === preferred?.lesson.uid)
    ? preferred : manual ? target(manual) : undefined
  return { preferred, custom, effective }
}
export function matches(q: Source, unit: string, task = '') {
  const link = relation(q).effective
  return (!unit || (!!link && unitValue(link.lesson) === unit)) && (!task || !!link?.tasks.includes(task))
}
