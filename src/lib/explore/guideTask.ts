import { z } from 'zod'
import { itinerary, lessons, limits, type LessonId } from '../../../shared/explore/guide.js'
import { features, type FeatureId } from '../../../shared/explore/features.js'
import { curveFrame, catFrame, describeChanges } from '../../../shared/explore/facts.js'
import { createExperiment, type Experiment } from './experiment.js'

export const guideSpot = { x: 100, y: -38 }
type Receipt = { id: LessonId; detail: string; skipped: boolean }
type Task = {
  status: 'running' | 'paused' | 'complete' | 'expired'
  index: number; actions: number; remaining: number
  receipts: Receipt[]
}

export function createGuideTask(input: LessonId[], session: string, now = Date.now) {
  const steps = itinerary.parse(input)
  const labs = new Map<FeatureId, Experiment>()
  const listeners = new Set<() => void>()
  let since = now()
  let state: Task = { status: 'running', index: 0, actions: 0, remaining: limits.elapsed, receipts: [] }
  function update(patch: Partial<Task>) {
    state = { ...state, ...patch }
    listeners.forEach(listener => listener())
  }
  function remaining() {
    return Math.max(0, state.remaining - (state.status === 'running' ? Math.max(0, now() - since) : 0))
  }
  function active(id: LessonId) {
    if (state.status !== 'running' || steps[state.index] !== id) return false
    if (remaining() > 0) return true
    update({ status: 'expired' })
    return false
  }
  function lab(id: LessonId) {
    const lesson = lessons[id]
    if (!('feature' in lesson)) return
    const feature = features.find(f => f.id === lesson.feature)
    if (!feature) return
    let instance = labs.get(feature.id)
    if (!instance) {
      instance = createExperiment(feature, session + ':' + feature.id)
      labs.set(feature.id, instance)
    }
    return { feature, instance, patch: lesson.patch }
  }
  function reserve(id: LessonId) {
    if (!active(id) || state.actions >= limits.actions) return false
    update({ actions: state.actions + 1 })
    return true
  }
  function apply(id: LessonId, revision: number) {
    const target = lab(id)
    if (!target || state.receipts[state.index] || !active(id)) return false
    const { feature, instance, patch } = target
    const before = instance.snapshot()
    const request = { ...before, revision, action: { type: 'set' as const, values: patch, compare: true } }
    if (!instance.preview(request).ok || !reserve(id)) return false
    const result = instance.dispatch(request)
    if (!result.ok) return false
    const values = result.state.values
    const point = (p: { x: number; y: number }) => '(' + Math.round(p.x) + ', ' + Math.round(p.y) + ')'
    let effect: string
    if (feature.id === 'interactive-cat') effect = '转头 ' + catFrame(guideSpot, true, values).pose.rotDeg.toFixed(1) + '°'
    else {
      const { a, b } = curveFrame(values)
      effect = '控制点 ' + point(a) + '、' + point(b)
    }
    const detail = describeChanges(feature, result.before, values) + ' · ' + effect
    update({ receipts: [...state.receipts, { id, detail, skipped: false }] })
    return true
  }
  function advance(id: LessonId, skip = false) {
    if (!active(id)) return false
    const done = state.receipts[state.index]
    if (!done && !skip && lab(id)) return false
    const receipts = done ? state.receipts : [...state.receipts, { id, detail: skip ? '已跳过' : '已阅读', skipped: skip }]
    const index = state.index + 1
    update({ receipts, index, status: index === steps.length ? 'complete' : 'running' })
    return true
  }
  return {
    steps, lab, reserve, apply, advance, remaining,
    snapshot: () => state,
    subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn) } },
    pause() {
      if (state.status === 'running') update({ status: remaining() ? 'paused' : 'expired', remaining: remaining() })
    },
    resume() {
      if (state.status !== 'paused') return
      since = now()
      update({ status: 'running' })
    },
  }
}
export type GuideTask = ReturnType<typeof createGuideTask>

const historyKey = 'jay.explore.routes.v1'
const historySchema = z.array(z.strictObject({ date: z.int().positive(), steps: itinerary })).max(limits.history)
export type History = z.infer<typeof historySchema>
export function readRoutes(): History {
  try {
    return historySchema.parse(JSON.parse(localStorage.getItem(historyKey) ?? '[]'))
  } catch { return [] }
}
export function saveRoutes(routes: History) {
  try {
    if (!routes.length) localStorage.removeItem(historyKey)
    else localStorage.setItem(historyKey, JSON.stringify(historySchema.parse(routes)))
    return true
  } catch { return false }
}

// A bookmark is only a list of remaining IDs. Never restore a pending action or an approval.
const bookmarkKey = 'jay.explore.remaining.v1'
export function readBookmark(): LessonId[] {
  try { return itinerary.parse(JSON.parse(localStorage.getItem(bookmarkKey) ?? '[]')) }
  catch { return [] }
}
export function bookmark(ids: LessonId[]) {
  try {
    if (ids.length) localStorage.setItem(bookmarkKey, JSON.stringify(itinerary.parse(ids)))
    else localStorage.removeItem(bookmarkKey)
  } catch { /* The tour still works when storage is unavailable. */ }
}
