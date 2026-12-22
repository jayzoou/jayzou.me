import { useEffect, useState } from 'react'
import { chat, type Id, type Project } from './course'

type State = {
  visited: Id[]
  tried: Id[]
  solved: Id[]
  review: Id[]
  independent?: number
  lastStudied?: number
}
export const chatKey = 'jay.learn.coach.session.v1'
export const guideKey = 'jay.learn.guide.session.v1'
const progressKey = (project: Project) => 'jay.learn.' + project.key + '.v1'
const initial: State = { visited: [], tried: [], solved: [], review: [] }

function read(project: Project): State {
  const data = JSON.parse(localStorage.getItem(progressKey(project)) ?? 'null')
  const ids = (items: unknown) => Array.isArray(items)
    ? [...new Set(items.filter((x): x is Id => project.units.some(u => x === u.id)))] : []
  return {
    visited: ids(data?.visited), tried: ids(data?.tried),
    solved: ids(data?.solved), review: ids(data?.review),
    lastStudied: Number.isFinite(data?.lastStudied) ? data.lastStudied : undefined,
    independent: Number.isInteger(data?.independent) && data.independent >= 0 && data.independent <= 3
      ? data.independent : undefined,
  }
}

function add(list: Id[], id: Id) {
  return [...list.filter(item => item !== id), id]
}

export function useProgress(project: Project = chat, id?: Id, lab = false) {
  const { units } = project
  const key = progressKey(project)
  const [state, setState] = useState(initial)
  const [temporary, setTemporary] = useState(false)
  useEffect(() => {
    function sync() {
      try { setState(read(project)) } catch { setTemporary(true) }
    }
    try {
      const stored = read(project)
      const next = id && !lab ? { ...stored, lastStudied: Date.now(), visited: add(stored.visited, id) } : stored
      setState(next)
      if (id && !lab) localStorage.setItem(key, JSON.stringify(next))
    } catch {
      setTemporary(true)
    }
    function change(event: StorageEvent) {
      if (event.key === key || !event.key) sync()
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
  }, [id, key, lab, project])

  function commit(next: State) {
    setState(next)
    try { localStorage.setItem(key, JSON.stringify(next)); setTemporary(false) } catch { setTemporary(true) }
  }

  function mark(kind: 'tried' | 'solved' | 'review') {
    if (!id) return
    const list = state[kind]
    if (list.includes(id) && kind !== 'review') return
    const items = kind === 'review' && list.includes(id) ? list.filter(x => x !== id) : add(list, id)
    commit({ ...state, [kind]: items, visited: lab ? state.visited : add(state.visited, id) })
  }

  function reset() {
    if (!window.confirm('清除《' + project.title + '》的进度、复习标记和本标签页的练习内容？')) return
    try { sessionStorage.removeItem(project === chat ? chatKey : guideKey) } catch { setTemporary(true) }
    commit(initial)
  }
  function finishChallenge(independent: number) {
    commit({ ...state, independent, solved: add(state.solved, 'challenge'),
      tried: add(state.tried, 'challenge'), visited: add(state.visited, 'challenge') })
  }
  const last = state.visited.at(-1)
  const after = units.findIndex(u => u.id === last) + 1
  const pending = [...units.slice(after), ...units.slice(0, after)].find(u => !state.solved.includes(u.id))
  const resume = last && !state.solved.includes(last) ? last : pending?.id
  return { ...state, project, temporary, mark, reset, resume, finishChallenge }
}

export type Progress = ReturnType<typeof useProgress>
