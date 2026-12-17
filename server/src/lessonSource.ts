import { readFile } from 'node:fs/promises'
import type { LessonStep, LessonNode } from '../../shared/ai/lesson.js'

// Filenames are selected from the published curriculum, never a request field.
export async function lessonSource(course: 'streaming' | 'sdk' | 'agent', revision: string, nodes: LessonNode[], step: LessonStep, line?: number) {
  const path = step.file.startsWith('day11/') ? 'streaming/' + step.file.slice(6) :
    step.file.startsWith('coach/') ? 'sdk/' + step.file.slice(6) : course + '/' + step.file
  const rows = (await readFile(new URL('../../pages/posts/ai/' + path + '.txt', import.meta.url), 'utf8'))
    .trimEnd().split('\n')
  if (line && line > rows.length) return
  const target = line ?? step.start
  const covers = (s: typeof step) => s.file === step.file && s.start <= target && target <= s.end
  const match = covers(step) ? step : nodes.flatMap(n => n.steps).find(covers)
  const start = Math.max(1, Math.min(match?.start ?? target, target - 8))
  const end = Math.max(match?.end ?? target, target + 8)
  return { revision, file: step.file, line, selected: line ? rows[line - 1] : undefined,
    purpose: match?.why, code: rows.slice(start - 1, end).map((row, i) => (i + start) + ' ' + row).join('\n') }
}
