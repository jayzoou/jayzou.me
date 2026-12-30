import test from 'node:test'
import assert from 'node:assert/strict'
import { confirmTrial, observeLibrary, sameEvidence, startTrial, stopTrial, type Library } from '../../shared/ai/libraryAgent.js'
import { advance, compare, fromStart } from '../../shared/ai/experimentReview.js'

const input = { k: 2, omit: true, zero: true }
const start = (values: Library = input) => startTrial(values, 'task-a', 3, 100)

test('原有单步恢复原文仍会错引，副本依回执换第二步，已支持时不再提案', () => {
  const original = fromStart({ id: 'library', current: input, before: input })
  const old = advance(original, compare(original).suggested.change)
  assert.equal(compare(old).result, '引用指向别的资料')
  for (const [k, omit, zero, changes] of [
    [2, false, false, []], [1, true, false, ['omit']], [2, false, true, ['zero']],
    [2, true, true, ['omit', 'zero']], [1, true, true, ['zero', 'omit']],
  ] as const) {
    const values = { k, omit, zero }
    let state = start(values)
    for (const change of changes) {
      assert.equal(state.pending?.change, change)
      state = confirmTrial(state, state.pending!, 200)
      const receipt = state.receipts.at(-1)!
      assert.deepEqual(receipt.before, { ...receipt.after, [change]: true })
      assert.deepEqual(receipt.observation, observeLibrary(receipt.after))
      assert.notEqual(receipt.observation.summary, observeLibrary(receipt.before).summary)
    }
    assert.deepEqual(values, { k, omit, zero })
    assert.equal(state.pending, undefined)
    assert.equal(state.receipts.length, changes.length)
    assert.equal(observeLibrary(state.copy).supported, true)
  }
})

test('过期输入、版本、步骤、跨任务、重复、超时或预算耗尽均不执行，拒绝或取消后迟到的确认无效', () => {
  const state = start()
  const plan = state.pending!
  for (const change of [{ task: 'other' }, { step: 2 }, { revision: 4 }, { version: -1 },
    { before: { ...input, k: 1 } }, { change: 'zero' as const }, { source: '已有模型建议' as const }]) {
    const denied = confirmTrial(state, { ...plan, ...change }, 1000)
    assert.equal(denied.receipts.length, 0)
    assert.match(denied.stop!, /过期/)
  }
  assert.match(confirmTrial(state, plan, state.expires).stop!, /超时/)
  const next = confirmTrial(state, plan, 200)
  const duplicate = confirmTrial(next, plan, 201)
  assert.equal(duplicate.receipts.length, 1)
  assert.match(duplicate.stop!, /重复/)
  const over = { ...next, receipts: [...next.receipts, ...next.receipts] }
  assert.match(confirmTrial(over, next.pending!, 201).stop!, /上限/)
  for (const stop of ['拒绝', '取消']) {
    const ended = stopTrial(next, stop)
    assert.equal(confirmTrial(ended, next.pending!, 202), ended)
  }
})

test('模型建议必须是有用的白名单修改，后续依据实际回执', () => {
  for (const change of ['cancel', 'strategy', 'k', 'counterMode'] as const) {
    assert.equal(startTrial(input, 't', 0, 0, change).pending, undefined)
  }
  assert.equal(startTrial({ ...input, omit: false }, 't', 0, 0, 'omit').pending, undefined)
  const state = startTrial(input, 't', 0, 0, 'zero')
  assert.equal(state.pending?.source, '已有模型建议')
  const next = confirmTrial(state, state.pending!, 100)
  assert.equal(next.pending?.change, 'omit')
  assert.equal(next.pending?.source, '本地规则')
})


test('重复观测只比较证据，换个说法不能继续执行，拒绝越界的候选数', () => {
  const actual = observeLibrary(input)
  assert.ok(sameEvidence(actual, { ...actual, summary: '另一种解释' }))
  assert.ok(!sameEvidence(actual, observeLibrary({ ...input, zero: false })))
  assert.ok(!sameEvidence(actual, observeLibrary({ ...input, omit: false })))
  assert.ok(!sameEvidence(actual, observeLibrary({ ...input, k: 1 })))
  for (const k of [0, 1.5, 3]) assert.equal(start({ ...input, k }).pending, undefined)
})
