import test from 'node:test'
import assert from 'node:assert/strict'
import { defaults } from '../../shared/ai/ragLab.js'
import { baseline, blindSummary, feedback, grade, inspect, newCases, shifted, submitRound, type Diagnosis, type Round } from '../../shared/ai/ragPractice.js'

test('证据按本轮编号找，合段后只出现周六相同的时间也不能支持周日', () => {
  assert.equal(inspect(baseline).kind, 'supported')
  assert.equal(inspect(shifted).kind, 'shifted')
  assert.equal(inspect(shifted).evidence, 0)
  assert.equal(inspect({ ...shifted, k: 1 }).kind, 'shifted')
  assert.equal(inspect({ ...shifted, k: 1, omit: true }).kind, 'missing')
  const values = { ...defaults, grouped: true, wrong: true }
  assert.equal(inspect(values).cited?.content, '周日 9:00–17:00，周六 9:00–19:00')
  assert.equal(inspect(values).kind, 'value')
  assert.equal(grade(values, { kind: 'value', evidence: 1 }), true)
  assert.equal(grade(values, { kind: 'value', evidence: 0 }), false)
  assert.equal(grade(values, { kind: 'shifted', evidence: 1 }), false)
})

test('五分钟只做一道，十分钟覆盖三个首错点，预测决定新题顺序', () => {
  for (const prediction of ['shifted', 'missing', 'value', 'supported', undefined] as const) {
    const full = newCases(10, prediction)
    assert.deepEqual(newCases(5, prediction), full.slice(0, 1))
    assert.deepEqual(full.map(v => inspect(v).kind).sort(), ['missing', 'shifted', 'value'])
    for (const values of full) {
      assert.notDeepEqual(values, baseline)
      assert.notDeepEqual(values, shifted)
    }
  }
  assert.equal(newCases(5, 'shifted')[0]?.wrong, true)
  assert.equal(newCases(5, 'missing')[0]?.omit, true)
})

test('独立组合要求同时找对错误和证据，包含零起点只有一条候选的情况', () => {
  const checks: [Partial<typeof defaults>, Diagnosis, number][] = [
    [{ k: 4, zero: true }, 'shifted', 0], [{ k: 1, wrong: true }, 'value', 1],
    [{ k: 5, grouped: true, omit: true }, 'missing', -1], [{ k: 4, wrong: true }, 'value', 1],
    [{ k: 4, omit: true }, 'missing', -1], [{ k: 1, zero: true }, 'shifted', 0],
  ]
  for (const [change, kind, evidence] of checks) {
    const values = { ...defaults, ...change }
    assert.equal(grade(values, { kind, evidence }), true)
    assert.equal(grade(values, { kind, evidence: 2 }), false)
    assert.equal(grade(values, { kind: 'supported', evidence }), false)
  }
})

test('同一判断选不同依据，分别练找原文与引用不存在，回看或跳过后不换题', () => {
  const fixed = newCases(10).map(values => ({ values }))
  const right = { kind: 'shifted', evidence: 0 } as const
  const mistaken = { kind: 'supported', evidence: 1 } as const
  const bySource = submitRound(fixed, 0, mistaken, true)
  const byNumber = submitRound(fixed, 0, { ...mistaken, evidence: 0 }, true)
  assert.deepEqual(bySource[1]?.values, { ...fixed[0]?.values, omit: true })
  assert.deepEqual(byNumber[1]?.values, { ...fixed[0]?.values, k: 1 })
  assert.equal(inspect(byNumber[1]!.values).cited, undefined)
  assert.equal(submitRound(bySource, 0, right, true), bySource)
  assert.equal(submitRound(fixed, 0, mistaken, false)[1], fixed[1])
  assert.equal(submitRound(fixed, 0, right, true)[1], fixed[1])
  const visited = { ...fixed[1]!, seen: true }
  assert.equal(submitRound([fixed[0]!, visited], 0, mistaken, true)[1], visited)
})

test('按首次实际错因变动一个条件，能产生有依据的对照，正确结论配错原文不得分', () => {
  const value = newCases(10, 'shifted')[0]!
  const wrong = { kind: 'supported', evidence: 1 } as const
  const rows = submitRound([{ values: value }, { values: shifted }], 0, wrong, true)
  assert.deepEqual(rows[1]?.values, { ...value, wrong: false })
  const item = inspect(rows[1]!.values)
  assert.equal(item.kind, 'supported')
  assert.equal(feedback(item, { ...wrong, evidence: 2 }).mistake, 'evidence')
  assert.equal(feedback(item, { kind: 'value', evidence: 1 }).mistake, 'supported')
  const one = inspect({ ...shifted, k: 1 })
  assert.equal(feedback(one, { ...wrong, evidence: 0 }).mistake, 'absent')
})

test('闭卷五题联合判分，只计首次出现过的同类错误，跳过单列', () => {
  const training: Round[] = [{ values: shifted, first: { kind: 'supported', evidence: 0 } }]
  const result = blindSummary(training, [
    { kind: 'supported', evidence: 2 }, { kind: 'supported', evidence: 2 }, undefined,
    { kind: 'missing', evidence: -1 }, { kind: 'value', evidence: 1 },
  ])
  assert.equal(result.correct, 2)
  assert.equal(result.skipped, 1)
  assert.equal(result.repeated, 1)
  assert.match(result.rows[0]!, /再次出现/)
  assert.equal(blindSummary(training, [
    { kind: 'shifted', evidence: 2 }, { kind: 'supported', evidence: 1 }, { kind: 'shifted', evidence: 0 },
    { kind: 'missing', evidence: -1 }, { kind: 'value', evidence: 1 },
  ]).correct, 5)
})