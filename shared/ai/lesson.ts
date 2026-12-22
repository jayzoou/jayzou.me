export type LessonStep = { label: string; file: string; start: number; end: number; why: string }
export type LessonNode = {
  id: string; lane: string; column: number; label: string; name: string; payload: string; separate?: boolean; anchor?: string
  plain: string; technical: string; example: string; counter: string
  tip: { question: string; answer: string; step: number }
  focus: [number, number]; initial: number; steps: LessonStep[]
}

export type LessonPath = { id: string; title: string; summary: string; question?: string; nodes: LessonNode[] }

export type LessonView<E> = {
  path: string; node?: string; step: number; technical: boolean; expanded: boolean
  experiment: E; build: boolean; guide: boolean; wire: boolean
}

export function nodeSelector(paths: LessonPath[]) {
  return function select<E>(view: LessonView<E>, id?: string, wire = false): LessonView<E> {
    const path = paths.find(p => p.nodes.some(n => n.id === id))
    const node = path?.nodes.find(n => n.id === id)
    return { ...view, path: path?.id ?? view.path, node: node?.id, step: node?.initial ?? 0,
      expanded: !!node && view.expanded, guide: !!node && view.guide, wire: !!node && wire }
  }
}
