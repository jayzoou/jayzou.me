import type { Control, Feature, FeatureId } from '../../../shared/explore/features.js'
import type { Values, Action, ActionRequest } from '../../../shared/explore/actions.js'
export type { Values } from '../../../shared/explore/actions.js'

export function valid(control: Control, value: unknown) {
  switch (control.kind) {
    case 'switch': return typeof value === 'boolean'
    case 'choice': return control.options.some(option => option.value === value)
    case 'range': {
      if (typeof value !== 'number' || !Number.isFinite(value) || value < control.min || value > control.max) return false
      const ticks = (value - control.min) / control.step
      return Math.abs(ticks - Math.round(ticks)) < 1e-8
    }
  }
}

// One synchronous store per isolated experiment. A request can apply several parameters atomically.
export function createExperiment(feature: Feature & { id: FeatureId }, session: string, seed?: { values: Values; compare: boolean }) {
  const initial: Values = Object.freeze(Object.fromEntries(feature.controls.map(c => [c.key, c.initial])))
  const identity = { feature: feature.id, version: feature.version, session }
  type Frame = { values: Values; compare: boolean }
  const past: Frame[] = []
  const future: Frame[] = []
  const listeners = new Set<() => void>()
  let group: symbol | undefined
  function start(operation: 'initial' | Action['type']) {
    return { ...identity, revision: 0, previous: initial, compare: false, operation, values: initial, canUndo: false, canRedo: false }
  }
  let state = start('initial')
  function preview(request: ActionRequest) {
    const { action } = request
    const before = state.values
    const reject = (reason: string) => ({ ok: false as const, reason, state })
    if (request.feature !== feature.id || request.version !== feature.version) return reject('incompatible')
    if (request.session !== session || request.revision !== state.revision) return reject('stale')
    let values: Values
    let compare = state.compare
    if (action.type === 'undo' || action.type === 'redo') {
      const undo = action.type === 'undo'
      const previous = (undo ? past : future).at(-1)
      if (!previous) return reject('empty')
      values = previous.values
      compare = previous.compare
    } else {
      if (action.type === 'set') {
        if (action.compare !== undefined && typeof action.compare !== 'boolean') return reject('invalid')
        compare = action.compare ?? compare
        const patch = action.values
        if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return reject('invalid')
        for (const [key, value] of Object.entries(patch)) {
          const control = feature.controls.find(c => c.key === key)
          if (!control || !valid(control, value)) return reject('invalid')
        }
        values = Object.freeze({ ...before, ...patch })
      } else if (action.type === 'reset') { values = initial; compare = false }
      else return reject('unsupported')
      if (compare === state.compare && feature.controls.every(c => values[c.key] === before[c.key])) return reject('unchanged')
    }
    return { ok: true as const, values, compare }
  }
  function dispatch(request: ActionRequest, gesture?: symbol) {
    const next = preview(request)
    if (!next.ok) return next
    const { values, compare } = next
    const { action } = request
    const before = state.values
    const previousValues = gesture && gesture === group ? state.previous : before
    const frame = { values: before, compare: state.compare }
    if (action.type === 'undo' || action.type === 'redo') {
      const undo = action.type === 'undo'
      const source = undo ? past : future
      const destination = undo ? future : past
      source.pop()
      destination.push(frame)
      group = undefined
    } else {
      if (!gesture || gesture !== group) {
        past.push(frame)
        if (past.length > 20) past.shift()
      }
      group = gesture
      future.length = 0
    }
    state = { ...identity, revision: state.revision + 1, previous: previousValues, compare, operation: action.type, values, canUndo: !!past.length, canRedo: !!future.length }
    listeners.forEach(notify => notify())
    return { ok: true as const, before, state }
  }
  if (seed) {
    const restored = preview({ ...identity, revision: 0, action: { type: 'set', values: seed.values, compare: seed.compare } })
    if (restored.ok) state = { ...start('set'), revision: 1, values: restored.values, compare: restored.compare }
  }
  return {
    initial, preview, dispatch, snapshot: () => state,
    subscribe(notify: () => void) {
      listeners.add(notify)
      return () => { listeners.delete(notify) }
    },
    run(action: Action, gesture?: symbol) { return dispatch({ ...identity, revision: state.revision, action }, gesture) },
  }
}
export type Experiment = ReturnType<typeof createExperiment>
