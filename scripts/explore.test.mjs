import test from 'node:test'
import assert from 'node:assert/strict'
import { features } from '../shared/explore/features.ts'
import { createExperiment } from '../src/lib/explore/experiment.ts'
import { catDefaults, lookAt } from '../src/lib/catMotion.ts'
import { skillCurve } from '../src/lib/skillCurve.ts'
import { existsSync } from 'node:fs'

const [cat, curves] = features
test('exploration descriptions are serializable, point to real sources and have unique controls', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(features)), features)
  assert.equal(new Set(features.map(f => f.id)).size, features.length)
  for (const feature of features) {
    assert.ok(existsSync(feature.source.file))
    assert.equal(new Set(feature.controls.map(c => c.key)).size, feature.controls.length)
    const store = createExperiment(feature, 'check')
    assert.equal(store.run({ type: 'set', values: store.initial }).reason, 'unchanged')
  }
  assert.deepEqual(createExperiment(cat, 'cat').initial, { ...catDefaults, direction: 'toward', guides: true })
})

test('actions reject unknown keys, stale requests, invalid values and partial updates', () => {
  const store = createExperiment(cat, 'current')
  const initial = store.snapshot()
  const request = { feature: cat.id, version: cat.version, session: 'current', revision: 0, action: { type: 'set', values: { rotation: 20 } } }
  for (const values of [{ shift: -1 }, { shift: .11 }, { radius: NaN }, { radius: Infinity }, { radius: '1' },
    { rotation: 12, shift: 6 }, { constructor: 3 }, { guides: 0 }, { direction: 'left' }, { first: 0 }]) {
    assert.equal(store.run({ type: 'set', values }).reason, 'invalid')
  }
  assert.equal(store.dispatch({ ...request, session: 'other' }).reason, 'stale')
  assert.equal(store.dispatch({ ...request, version: 5 }).reason, 'incompatible')
  assert.equal(store.dispatch({ ...request, feature: curves.id }).reason, 'incompatible')
  assert.equal(store.snapshot(), initial)
  const receipt = store.dispatch(request)
  assert.equal(receipt.before.rotation, 8)
  assert.equal(receipt.state.values.rotation, 20)
  assert.equal(store.dispatch(request).reason, 'stale')
  assert.equal(store.snapshot().revision, 1)
})

test('one drag is one undo, redo branches are discarded and histories are bounded per session', () => {
  const graph = createExperiment(curves, 'graph')
  const drag = Symbol()
  for (const first of [3, 25, 75]) graph.run({ type: 'set', values: { first } }, drag)
  assert.equal(graph.snapshot().previous.first, 50)
  assert.equal(graph.run({ type: 'undo' }).state.values.first, 50)
  assert.equal(graph.snapshot().previous.first, 75)
  assert.equal(graph.snapshot().operation, 'undo')
  assert.equal(graph.snapshot().canUndo, false)
  assert.equal(graph.run({ type: 'redo' }).state.values.first, 75)
  graph.run({ type: 'reset' })
  assert.equal(graph.run({ type: 'undo' }).state.values.first, 75)
  for (let first = 1; first <= 25; first++) graph.run({ type: 'set', values: { first } })
  assert.equal(graph.snapshot().canRedo, false)
  for (let index = 0; index < 20; index++) graph.run({ type: 'undo' })
  assert.equal(graph.snapshot().values.first, 5)
  assert.equal(graph.snapshot().canUndo, false)
  assert.equal(createExperiment(curves, 'another').snapshot().values.first, 50)
})

test('cat tracks close pointers, clamps distant ones and can rotate independently of its eyes', () => {
  assert.deepEqual(lookAt(22, 32).left, { x: 22, y: 32 })
  const far = lookAt(1000, 36)
  assert.equal(far.rotDeg, 8)
  assert.ok(far.left.x <= 25.2)
  assert.deepEqual(lookAt(1000, 36, { ...catDefaults, rotation: 0 }).left, far.left)
  assert.equal(lookAt(-1000, 36).rotDeg, -8)
})

test('skill curves keep both endpoints while the tangent direction changes', () => {
  const from = { x: 0, y: 0 }
  const to = { x: 100, y: 50 }
  assert.equal(skillCurve(from, to, true).path, 'M0 0 C0 25 100 25 100 50')
  assert.equal(skillCurve(from, to, false, .2, .4).path, 'M0 0 C20 0 60 50 100 50')
})

test('comparison and several controls are previewed, applied and undone as a single local edit', () => {
  const store = createExperiment(cat, 'demo')
  const initial = store.snapshot()
  const request = { ...initial, action: { type: 'set', values: { rotation: 12, shift: 2 }, compare: true } }
  assert.equal(store.preview(request).compare, true)
  assert.equal(store.snapshot(), initial)
  assert.equal(store.dispatch({ ...request, action: { ...request.action, values: { rotation: 31 } } }).ok, false)
  assert.equal(store.snapshot(), initial)
  assert.equal(store.dispatch(request).state.compare, true)
  assert.equal(store.dispatch(request).reason, 'stale')
  assert.equal(store.run({ type: 'undo' }).state.compare, false)
  assert.deepEqual(store.snapshot().values, initial.values)
  assert.equal(store.run({ type: 'redo' }).state.compare, true)
  assert.equal(store.snapshot().values.rotation, 12)
  assert.equal(store.run({ type: 'reset' }).state.compare, false)
})
