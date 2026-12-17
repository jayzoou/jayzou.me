import { nodeSelector, type LessonView } from '../../shared/ai/lesson'
import { agentNodes, agentPaths } from '../../shared/ai/agentLesson'
import { agentDefaults, agentExperiment, type AgentExperiment } from '../../shared/ai/agentState'

type View = LessonView<AgentExperiment>
export const selectNode = nodeSelector(agentPaths)
export const initialView: View = {
  path:'loop', technical:false, expanded:false, guide:false, wire:false, build:false, step:0, experiment:agentDefaults,
}

const keys = Object.keys(agentDefaults) as (keyof AgentExperiment)[]
export function encodeView(view: View) {
  const flags = [view.technical, view.expanded, view.guide, view.wire, view.build]
  return '#agent=' + [view.path, view.node ?? '-', view.step, flags.map(Number).join(''),
    ...keys.map(key => Number(view.experiment[key]))].join('.')
}

export function decodeView(hash: string): View | undefined {
  const target = agentNodes.find(n => hash === '#' + n.anchor)
  if (target) return selectNode(initialView, target.id)
  if (!hash.startsWith('#agent=') || hash.length > 240) return
  const [path,id,step,flags,...values] = hash.slice(7).split('.')
  const route = agentPaths.find(p => p.id === path)
  const node = route?.nodes.find(n => n.id === id)
  if (!route || !/^[01]{5}$/.test(flags) || (id === '-' ? step !== '0' : !node?.steps[Number(step)])) return
  const [technical,expanded,guide,wire,build] = [...flags].map(f => f === '1')
  const experiment = agentExperiment.safeParse(Object.fromEntries(keys.map((key,i) =>
    [key, typeof agentDefaults[key] === 'boolean' ? values[i] === '1' : Number(values[i])])))
  if (!experiment.success || (expanded && !(technical && node)) || (build && !technical)) return
  const view = { path, node: node?.id, step: Number(step), technical, expanded, guide, wire, build, experiment: experiment.data }
  return encodeView(view) === hash ? view : undefined
}
