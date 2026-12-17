import { paths, ragNodes } from '../../shared/ai/rag'
import { defaults, type Experiment } from '../../shared/ai/ragLab'

export type View = {
  path: string; node?: string; step: number; technical: boolean; expanded: boolean
  experiment: Experiment; build: boolean; guide: boolean; wire: boolean
}

export const initialView: View = {
  path: 'answer', step: 0, technical: false, expanded: false,
  experiment: defaults, build: false, guide: false, wire: false,
}

export function selectNode(view: View, id?: string, wire = false): View {
  const path = paths.find(p => p.nodes.some(n => n.id === id))
  const node = path?.nodes.find(n => n.id === id)
  return { ...view, path: path?.id ?? view.path, node: node?.id, step: node?.initial ?? 0,
    expanded: !!node && view.expanded, guide: !!node && view.guide, wire: !!node && wire }
}

export function encodeView(view: View) {
  const e = view.experiment
  const flags = [view.technical, view.expanded, view.build, view.guide, view.wire, e.grouped, e.omit, e.zero, e.wrong]
  return '#rag=' + [view.path, view.node || '-', view.step, e.k, flags.map(Number).join('')].join('.')
}

export function decodeView(hash: string): View | undefined {
  const match = /^#rag=(ingest|answer|verify)\.([a-z]+|-)\.([0-9])\.([1-5])\.([01]{9})$/.exec(hash)
  if (!match) return
  const [, path, id, index, k, flags] = match
  const node = ragNodes.find(n => n.id === id)
  const step = Number(index)
  if (id !== '-' && (!node?.steps[step] || !paths.find(p => p.id === path)?.nodes.includes(node))) return
  const [technical, expanded, build, guide, wire, grouped, omit, zero, wrong] = [...flags].map(x => x === '1')
  return { path, node: node?.id, step: node ? step : 0, technical, expanded: !!node && technical && expanded,
    build: build && technical, guide: !!node && guide, wire: !!node?.payload && wire,
    experiment: { k: Number(k), grouped, omit, zero, wrong } }
}
