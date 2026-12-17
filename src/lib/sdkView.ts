import { nodeSelector, type LessonView } from '../../shared/ai/lesson'
import { sdkNodes, sdkPaths } from '../../shared/ai/sdkLesson'
import { sdkDefaults, sdkExperiment, protocols, failures, topics, difficulties, levels, outputCases, finishes,
  type SdkExperiment } from '../../shared/ai/sdkState'

type View = LessonView<SdkExperiment>
export const selectNode = nodeSelector(sdkPaths)
export const initialView: View = {
  path: 'protocol', technical: false, expanded: false, guide: false, wire: false, build: false, step: 0,
  experiment: sdkDefaults,
}

// Only public controls are encoded. Do not serialize tutor state or source selections.
export function encodeView(view: View) {
  const e = view.experiment
  const flags = [view.technical, view.expanded, view.guide, view.wire, view.build, e.retried, e.lock, e.refreshed]
  return '#sdk=' + [view.path, view.node ?? '-', view.step, flags.map(Number).join(''),
    protocols.indexOf(e.protocol), failures.indexOf(e.failure), e.frame, topics.indexOf(e.topic),
    difficulties.indexOf(e.difficulty), e.count, e.phase, e.levels.map(l => levels.indexOf(l)).join(''),
    outputCases.indexOf(e.output), finishes.indexOf(e.finish), e.load, e.generation, e.save, e.duration, e.stage, e.historyIndex].join('.')
}

export function decodeView(hash: string): View | undefined {
  const target = sdkNodes.find(n => hash === '#' + n.anchor)
  if (target) return selectNode(initialView, target.id)
  if (!hash.startsWith('#sdk=') || hash.length > 160) return
  const [path, id, step, flags, protocol, failure, frame, topic, difficulty, count, phase, ratings,
    output, finish, load, generation, save, duration, stage, historyIndex] = hash.slice(5).split('.')
  const route = sdkPaths.find(p => p.id === path)
  const node = route?.nodes.find(n => n.id === id)
  if (!route || !/^[01]{8}$/.test(flags) || !/^[012]{4}$/.test(ratings) ||
    (id === '-' ? step !== '0' : !node?.steps[Number(step)])) return
  const [technical,expanded,guide,wire,build,retried,lock,refreshed] = [...flags].map(f => f === '1')
  const experiment = sdkExperiment.safeParse({
    protocol: protocols[Number(protocol)], failure: failures[Number(failure)], frame: Number(frame),
    topic: topics[Number(topic)], difficulty: difficulties[Number(difficulty)], count: Number(count), phase: Number(phase),
    levels: [...ratings].map(v => levels[Number(v)]), output: outputCases[Number(output)], finish: finishes[Number(finish)],
    retried, lock, refreshed, load: Number(load), generation: Number(generation), save: Number(save), duration: Number(duration),
    stage: Number(stage), historyIndex: Number(historyIndex),
  })
  if (!experiment.success || (expanded && !(technical && node)) || (build && !technical)) return
  const view = { path, node: node?.id, step: Number(step), technical, expanded, guide, wire, build, experiment: experiment.data }
  return encodeView(view) === hash ? view : undefined
}
