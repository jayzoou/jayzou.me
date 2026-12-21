import { nodeSelector, type LessonView } from '../../shared/ai/lesson'
import { streamNodes, streamPaths } from '../../shared/ai/streaming'
import { playback } from '../../shared/ai/streamLab'
import { defaults, streamExperiment, type StreamExperiment } from '../../shared/ai/streamState'

type View = LessonView<StreamExperiment>
export const selectNode = nodeSelector(streamPaths)
export const initialView: View = {
  path: 'reply', step: 0, technical: false, expanded: false, experiment: defaults,
  build: false, guide: false, wire: false,
}

export function encodeView(v: View) {
  const e = v.experiment
  const flags = [v.technical, v.expanded, v.build, v.guide, v.wire, e.incremental, e.rollback, e.buffered]
  return '#streaming=' + [v.path, v.node || '-', v.step, flags.map(Number).join(''), e.tick, e.split,
    e.end, e.phase, e.turn, e.limit, e.budget, e.session, e.latency, e.paint].join('.')
}

export function decodeView(hash: string): View | undefined {
  if (hash === '#stream-bytes') return { ...initialView, experiment: { ...defaults, tick: 4, split: 'demo', incremental: true } }
  const target = streamNodes.find(n => hash === '#' + n.anchor)
  if (target) return selectNode(initialView, target.id)
  if (!hash.startsWith('#streaming=') || hash.length > 160) return
  const values = hash.slice(11).split('.')
  const [path, id, index, flags, tick, split, end, phase, turn, limit, budget, session, latency, paint] = values
  const route = streamPaths.find(p => p.id === path)
  const node = route?.nodes.find(n => n.id === id)
  const step = Number(index)
  if (values.length !== 14 || !route || !/^[01]{8}$/.test(flags) || !/^\d$/.test(index)
    || (id === '-' ? step !== 0 : !node?.steps[step])) return
  const [technical, expanded, build, guide, wire, incremental, rollback, buffered] = [...flags].map(v => v === '1')
  const result = streamExperiment.safeParse({ tick: Number(tick), split, incremental, end, phase: Number(phase),
    turn: Number(turn), limit: Number(limit), budget: Number(budget), session, rollback, latency: Number(latency),
    buffered, paint: Number(paint) })
  if (!result.success) return
  const run = playback(result.data)
  if (run.tick !== result.data.tick || (run.stopped && (run.moment.done || run.moment.failed))) return
  return { path, node: node?.id, step, technical, expanded: technical && !!node && expanded, build: technical && build,
    guide: !!node && guide, wire: !!node && wire, experiment: result.data }
}
