import { local, storageKey, sessionData } from './edition'
import { useEffect, useRef, useState } from 'react'
import { chat, courseGroups, groupFor, progressKey, type CourseGroup, type Id, type LessonEntry, type Project } from './course'
import { failedRead, personalRecords, readRecord, skipVisit, supportsLesson, writeRecord } from './records'

export type State = {
  visited: string[]
  tried: string[]
  solved: string[]
  review: string[]
  completed?: string[]
  independent?: number
  lastStudied?: number
}
export const chatKey = 'jay.learn.coach.session.v1'
export const guideKey = 'jay.learn.guide.session.v1'
const initial: State = { visited: [], tried: [], solved: [], review: [] }
const fields = ['visited', 'tried', 'solved', 'review', 'completed'] as const

// Missing legacy fields are unknown. Never save a filtered subset of an unfamiliar record.
function read(group: CourseGroup): State {
  const key = progressKey(group)
  const raw = readRecord<State>(key, initial)
  if (failedRead(key) || !raw || Object.keys(raw).some(k => ![...fields, 'lastStudied', 'independent'].includes(k)))
    throw Error('进度格式无法识别')
  const data = { ...initial, ...raw }
  for (const field of fields) {
    const list = data[field]
    if (list === undefined && field === 'completed') continue
    if (!Array.isArray(list) || list.length !== new Set(list).size || list.some(id =>
      !group.lessons.some(u => u.id === id && (field !== 'solved' || u.renderer === 'project') &&
        (field !== 'completed' || (u.renderer !== 'project' && data.visited.includes(id))))))
      throw Error('课节记录不完整')
  }
  if ((data.lastStudied !== undefined && (!Number.isSafeInteger(data.lastStudied) || data.lastStudied < 0)) ||
      (data.independent !== undefined && (group.key !== chat.key || ![0,1,2,3].includes(data.independent))))
    throw Error('时间或成绩无法核对')
  return data
}

export function done(state: State, lesson: LessonEntry) {
  return lesson.renderer === 'project' ? state.solved.includes(lesson.id) : !!state.completed?.includes(lesson.id)
}
export function resumeLesson(group: CourseGroup, state: State) {
  const { lessons } = group
  const last = state.visited.slice().reverse().map(id => lessons.find(u => u.id === id)).find(u => u !== undefined)
  if (last && !done(state, last)) return last
  const after = last ? lessons.indexOf(last) + 1 : 0
  return [...lessons.slice(after), ...lessons.slice(0, after)].find(u => !u.optional && !done(state, u))
}
function add(list: string[], id: string) {
  return [...list.filter(item => item !== id), id]
}

// A click may be immediately followed by navigation. Check the original and
// persist synchronously, retaining a conflicting edit outside active progress.
function saveLocal(group: CourseGroup, previous: State, next: State) {
  const key = progressKey(group)
  try {
    if (JSON.stringify(read(group)) === JSON.stringify(previous) && writeRecord(key, next) &&
        JSON.stringify(read(group)) === JSON.stringify(next)) return true
    local.setItem('jay.held.v1.' + crypto.randomUUID(), JSON.stringify({ key, previous, value: next }))
  } catch { /* Unreadable storage must never be replaced. */ }
  return false
}

export function useCourse(group: CourseGroup, id?: string, lab = false) {
  const key = progressKey(group)
  const [state, setState] = useState(initial)
  const current = useRef(initial)
  const locked = useRef(false)
  const [temporary, setTemporary] = useState(false)
  const [incompatible, setIncompatible] = useState(false)
  function update(next: State) {
    current.current = next
    setState(next)
  }
  useEffect(() => {
    locked.current = false
    function sync(visit = false) {
      try {
        const stored = read(group)
        const unsupported = group.lessons.some(u => u.renderer !== 'project' &&
          (u.id === id || stored.visited.includes(u.id)) && !supportsLesson(u.uid))
        setIncompatible(unsupported)
        update(stored)
        if (!visit || !id || lab || unsupported || skipVisit(key)) return
        const next = { ...stored, lastStudied: Math.max(Date.now(), stored.lastStudied ?? 0), visited: add(stored.visited, id) }
        update(next)
        if (personalRecords()) setTemporary(!writeRecord(key, next))
        else if (!saveLocal(group, stored, next)) setTemporary(true)
      } catch { locked.current = true; setTemporary(true) }
    }
    sync(true)
    function change(event: StorageEvent) {
      if (!personalRecords() && (event.key === storageKey(key) || !event.key)) sync()
    }
    function restore(event: PageTransitionEvent) {
      if (event.persisted) sync()
    }
    window.addEventListener('storage', change)
    window.addEventListener('pageshow', restore)
    return () => {
      window.removeEventListener('storage', change)
      window.removeEventListener('pageshow', restore)
    }
  }, [id, key, lab, group])

  function commit(next: State, reset = false) {
    if (incompatible || locked.current) return false
    const previous = current.current
    update(next)
    if (personalRecords()) {
      setTemporary(!writeRecord(key, next, reset ? 'reset' : undefined))
    } else if (temporary || !saveLocal(group, previous, next)) {
      setTemporary(true)
      return false
    }
    return true
  }
  function mark(kind: 'tried' | 'solved' | 'review' | 'completed') {
    if (!id) return
    const before = current.current
    const list = before[kind] ?? []
    if (list.includes(id) && kind !== 'review') return
    const items = kind === 'review' && list.includes(id) ? list.filter(x => x !== id) : add(list, id)
    commit({ ...before, [kind]: items, visited: lab ? before.visited : add(before.visited, id) })
  }
  function finishChallenge(independent: number) {
    const before = current.current
    commit({ ...before, independent, solved: add(before.solved, 'challenge'),
      tried: add(before.tried, 'challenge'), visited: add(before.visited, 'challenge') })
  }
  return { ...state, temporary, incompatible, mark, finishChallenge, clear: () => commit(initial, true) }
}

export function useProgress(project: Project = chat, id?: Id, lab = false) {
  const group = groupFor(project.key)
  const state = useCourse(group, id, lab)
  function reset() {
    if (state.temporary || state.incompatible || !window.confirm('清除《' + project.title +
        (personalRecords() ? '》的个人进度和复习标记？旧版本保留，本标签页的演示内容不变。' : '》的进度、复习标记和本标签页的练习内容？'))) return
    if (state.clear() && !personalRecords()) try { sessionData.removeItem(project === chat ? chatKey : guideKey) } catch { /* Progress is independent. */ }
  }
  const required = group.lessons.filter(u => !u.optional)
  const resume = resumeLesson({ ...group, lessons: required }, state)
  return { ...state, project, reset, resume: project.units.find(u => u.id === resume?.id)?.id }
}

// One read pass for the other groups. Project cards own their state and can reset it immediately.
export function useTopics(includeProjects = false) {
  const [topics, set] = useState<Record<string, State>>({})
  useEffect(() => {
    function sync() {
      const next: Record<string, State> = {}
      for (const group of courseGroups) {
        if (!includeProjects && group.lessons.some(u => u.renderer === 'project')) continue
        try { next[group.key] = read(group) } catch { /* Keep unreadable sources intact. */ }
      }
      set(next)
    }
    sync()
    window.addEventListener('storage', sync)
    window.addEventListener('pageshow', sync)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener('pageshow', sync)
    }
  }, [includeProjects])
  return topics
}
export type Progress = ReturnType<typeof useProgress>
