import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cluePosition, gradient, initial, nouns, prompt, pronoun, read, rounds, shorten, train, words, workbook } from '../src/lib/lab/attention.ts'

const snapshots = train()
const w = snapshots[rounds]
const pct = p => (p * 100).toFixed(2)
const original = prompt()
const alive = read(w, original)
const power = read(w, prompt(1))

test('the four pairs are absent in both orders, but the individual nouns appeared in training', () => {
  const training = workbook.filter(row => !row.held)
  const test = workbook.filter(row => row.held)
  assert.equal(training.length, 48)
  assert.equal(test.length, 16)
  assert.equal(new Set(workbook.map(row => row.ids.join(','))).size, 64)
  assert.equal(new Set(training.map(row => row.target)).size, 8)
  for (const row of test) {
    const pair = row.ids.filter(id => id < nouns.length)
    assert.equal(pair.length, 2)
    assert.ok(training.every(other => !pair.every(id => other.ids.includes(id))))
  }
  assert.equal(w.length, 384)
  assert.deepEqual(snapshots[0], initial())
  assert.equal(test.filter(row => read(snapshots[0], row.ids).winner === row.target).length, 1)
  assert.equal(test.filter(row => read(snapshots[30], row.ids).winner === row.target).length, 14)
  for (const row of workbook) assert.equal(read(w, row.ids).winner, row.target)
  assert.equal(pct(alive.probabilities[0]), '99.10')
  assert.equal(pct(power.probabilities[4]), '99.17')
})

test('even with the pronoun removed and with only four tokens all sixteen answers survive', () => {
  for (const row of workbook.filter(r => r.held)) {
    const withoutIt = shorten(row.ids, 1)
    const justFour = shorten(row.ids, 2)
    assert.deepEqual(withoutIt, row.ids.filter(i => words[i] !== '它'))
    assert.deepEqual(justFour, [row.ids[2], row.ids[4], row.ids[8], row.ids[10]])
    for (const ids of [withoutIt, justFour]) assert.equal(read(w, ids).winner, row.target)
  }
})

test('only positions to the right of the common prefix can see the change', () => {
  const left = read(w, original.slice(0, pronoun + 1))
  for (let i = 0; i <= pronoun; i++) {
    assert.deepEqual(alive.first[i], power.first[i])
    assert.deepEqual(alive.first[i], left.first[i])
    assert.equal(alive.first[i].weights.length, i + 1)
  }
  assert.notDeepEqual(alive.first[cluePosition].message, power.first[cluePosition].message)
  assert.notDeepEqual(alive.first.at(-1).message, power.first.at(-1).message)
  for (const r of [alive, power]) for (const state of [...r.first, r.answer]) {
    assert.ok(Math.abs(state.weights.reduce((a, b) => a + b, 0) - 1) < 1e-12)
  }
})

test('two attention layers, one answer loss, numerical gradients of all parameters', () => {
  const model = initial()
  const g = new Float64Array(model.length)
  const rows = workbook.filter(row => !row.held)
  for (const row of rows) gradient(model, g, row)
  const loss = () => rows.reduce((s, r) => s - Math.log(read(model, r.ids).probabilities[r.target]), 0)
  for (let i = 0; i < g.length; i++) {
    const was = model[i]
    const h = 1e-4
    model[i] = was + h
    const plus = loss()
    model[i] = was - h
    const minus = loss()
    model[i] = was
    assert.ok(Math.abs((plus - minus) / (2 * h) - g[i]) < 1e-7, 'parameter ' + i)
  }
})

test('removing a single final edge preserves layer one and renormalizes the others', () => {
  assert.equal(pct(alive.answer.weights[2]), '0.65')
  assert.equal(pct(alive.answer.weights[8]), '99.16')
  for (const [block, expected, top] of [[2, '99.12', '鱼'], [8, '36.73', '冷藏柜']]) {
    const cut = read(w, original, { block })
    assert.deepEqual(cut.first, alive.first)
    assert.equal(cut.answer.weights[block], 0)
    assert.equal(words[cut.winner], top)
    assert.equal(pct(cut.probabilities[0]), expected)
    assert.ok(Math.abs(cut.answer.weights.reduce((a, b) => a + b, 0) - 1) < 1e-12)
  }
})

test('changing only one value on its way to the clue can change the answer', () => {
  assert.equal(pct(alive.first[8].weights[2]), '97.18')
  assert.equal(pct(power.first[8].weights[2]), '0.09')
  assert.equal(pct(power.first[8].weights[4]), '99.76')
  for (const [substitute, prob] of [[1, '72.50'], [2, '98.67'], [3, '93.33']]) {
    const altered = read(w, original, { substitute })
    assert.deepEqual(altered.firstKeys, alive.firstKeys)
    for (const [i, row] of altered.first.entries()) {
      assert.deepEqual(row.weights, alive.first[i].weights)
      if (i !== cluePosition) assert.deepEqual(row, alive.first[i])
    }
    assert.notDeepEqual(altered.first[8].message, alive.first[8].message)
    assert.equal(altered.winner, substitute)
    assert.equal(pct(altered.probabilities[substitute]), prob)
    assert.equal(read(w, prompt(1), { substitute }).winner, 4)
  }
  assert.deepEqual(read(w, original), alive)
})

test('the borrowed shrimp value reaches the answer through the clue alone', () => {
  const changed = read(w, original, { substitute: 1 })
  assert.deepEqual(changed.answer.query, alive.answer.query)
  for (let i = 0; i < original.length; i++) {
    if (i === cluePosition) {
      assert.notDeepEqual(changed.keys[i], alive.keys[i])
      assert.notDeepEqual(changed.values[i], alive.values[i])
    } else {
      assert.deepEqual(changed.keys[i], alive.keys[i])
      assert.deepEqual(changed.values[i], alive.values[i])
    }
  }
  assert.equal(pct(changed.answer.weights[cluePosition]), '87.86')
  assert.deepEqual(Array.from(changed.answer.message.slice(0, 2), x => x.toFixed(2)), ['6.12', '7.12'])
})

test('the same pronoun can receive different numbers when only the animal to its left changes', () => {
  const loach = read(w, prompt(0, 3))
  const both = read(w, prompt(1, 3))
  assert.deepEqual(alive.first[pronoun].query, loach.first[pronoun].query)
  assert.deepEqual(loach.first[pronoun], both.first[pronoun])
  assert.deepEqual(Array.from(loach.first[pronoun].message, n => n.toFixed(3)), ['1.124', '-1.833'])
  assert.notDeepEqual(alive.first[pronoun].message, loach.first[pronoun].message)
  assert.deepEqual(alive.first[cluePosition].query, loach.first[cluePosition].query)
  assert.notDeepEqual(alive.first[cluePosition].query, power.first[cluePosition].query)
})

test('on the held fish question the matching pattern forms during training', () => {
  for (const [t, fish, fridge] of [[0, '10.47', '10.48'], [30, '43.89', '2.21'], [60, '97.18', '0.20']]) {
    const { weights } = read(snapshots[t], original).first[cluePosition]
    assert.equal(pct(weights[2]), fish)
    assert.equal(pct(weights[4]), fridge)
  }
  const crab = read(w, prompt(0, 2, 2))
  assert.equal(pct(crab.answer.weights[2]), '98.59')
  assert.equal(pct(crab.answer.weights[cluePosition]), '0.98')
  assert.equal(crab.winner, 2)
})

test('swapping two keys affects just the matching step of one row, leaving the values in place', () => {
  for (const ids of [original, prompt(1), prompt(0, 0, 0, true)]) {
    const baseline = read(w, ids)
    const changed = read(w, ids, { exchangeKeys: true })
    assert.deepEqual(changed.clueValues, baseline.firstValues)
    assert.deepEqual(changed.firstKeys, baseline.firstKeys)
    for (const [i, row] of changed.first.entries()) {
      const old = baseline.first[i]
      if (i !== cluePosition) assert.deepEqual(row, old)
      else {
        assert.deepEqual(row.query, old.query)
        assert.notDeepEqual(row.message, old.message)
        for (const [j, weight] of row.weights.entries()) {
          const previous = j === 2 ? 4 : j === 4 ? 2 : j
          assert.ok(Math.abs(weight - old.weights[previous]) < 1e-12)
        }
      }
    }
  }
  const changed = read(w, original, { exchangeKeys: true })
  assert.equal(words[changed.winner], '泥鳅')
  assert.equal(pct(changed.probabilities[changed.winner]), '98.56')
  assert.deepEqual(read(w, original), alive)
})

test('without the cue each pair has the same input and conflicting labels', () => {
  const pairs = new Map()
  let correct = 0
  for (const { ids, target } of workbook.filter(row => row.held)) {
    const input = shorten(ids, 3)
    assert.deepEqual(input, ids.filter((_, i) => i !== cluePosition))
    const key = input.join(',')
    if (!pairs.has(key)) pairs.set(key, new Set())
    pairs.get(key).add(target)
    if (read(w, input).winner === target) correct++
  }
  assert.equal(pairs.size, 8)
  for (const targets of pairs.values()) assert.equal(targets.size, 2)
  assert.equal(correct, 4)
})
