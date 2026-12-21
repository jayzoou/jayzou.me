import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  bias, channels, compareB, downhill, evaluate, fromB, exam, gradient, initial, landscape, lastRound, practice,
  portrait, predict, readout, seatPixel, side, stride, toB, traceB, train,
} from '../src/lib/lab/catDoor.ts'

const fixed = practice(false)
const mixed = practice(true)
const fresh = exam()
const start = initial()
const samePixels = rows => new Set(rows.map(row => row.pixels.join(',')))

test('only the seats change between workbooks, and no exam image is in either one', () => {
  for (const rows of [fixed, mixed]) {
    assert.equal(rows.length, 24)
    assert.equal(samePixels([...rows, ...fresh]).size, 32)
    for (const row of rows) assert.deepEqual(row.input, Float64Array.from(row.pixels, x => x / 255))
    for (const cat of [0, 1]) {
      const shots = rows.filter(row => row.label === cat)
      assert.equal(shots.length, 12)
      assert.equal(shots.filter(row => row.input[seatPixel] > row.input[seatPixel + 2]).length,
        rows === mixed ? 6 : cat * 12)
    }
  }
  const top = row => row.pixels.slice(0, 12 * side * 3)
  fixed.forEach((row, i) => {
    assert.deepEqual(top(row), top(mixed[i]))
    assert.equal(row.label, mixed[i].label)
  })
  assert.deepEqual(top(fresh[0]), top(fresh[2]))
  assert.deepEqual([...fresh[0].pixels.slice(seatPixel, seatPixel + 3)], [204, 68, 51])
  assert.deepEqual([...fresh[2].pixels.slice(seatPixel, seatPixel + 3)], [51, 122, 204])
})

const epsilon = 1e-5
function checkSlope(actual, value) {
  const numerical = (value(epsilon) - value(-epsilon)) / (2 * epsilon)
  assert.ok(Math.abs(actual - numerical) < 1e-8, actual + ' vs ' + numerical)
}

test('backpropagation agrees with finite differences through both layers', () => {
  assert.equal(start.length, 3081)
  for (const rows of [fixed, mixed]) {
    const slopes = gradient(start, rows)
    for (const index of [0, channels, stride + seatPixel, 3 * stride + 1, readout + 1, bias]) {
      checkSlope(slopes[index], d => {
        const model = start.slice()
        model[index] += d
        return evaluate(model, rows).loss
      })
    }
  }
  assert.equal(gradient(start, [fixed[0]])[readout + 1].toFixed(4), '-0.2171')
  assert.equal(gradient(start, fixed)[readout + 1].toFixed(5), '0.02364')
})

test('one picture gets slightly worse as the mean improves, then accuracy stays at 24', () => {
  for (const [step, loss, correct, confidence, weight] of [
    [0, '0.7095', 12, '52.09', '0.6586'], [1, '0.6821', 18, '51.95', '0.6538'],
    [2, '0.6586', 24, '52.88', '0.6554'], [40, '0.2052', 24, '84.06', '1.3672'],
  ]) {
    const w = train(start, fixed, step)
    const score = evaluate(w, fixed)
    assert.equal(score.loss.toFixed(4), loss)
    assert.equal(score.correct, correct)
    assert.equal((100 * predict(w, fixed[0].input).probability).toFixed(2), confidence)
    assert.equal(w[readout + 1].toFixed(4), weight)
  }
  assert.deepEqual(start, initial())
})

test('two perfect practice scores give different predictions when the cushions are swapped', () => {
  const a = train(start, fixed, lastRound)
  const b = train(start, mixed, lastRound)
  assert.equal(evaluate(a, fixed).correct, 24)
  assert.equal(evaluate(b, mixed).correct, 24)
  assert.equal(evaluate(a, fresh).correct, 4)
  assert.equal(evaluate(b, fresh).correct, 8)
  const pair = model => [fresh[0], fresh[2]].map(row => (100 * predict(model, row.input).probability).toFixed(1))
  assert.deepEqual(pair(a), ['83.6', '28.1'])
  assert.deepEqual(pair(b), ['68.5', '68.6'])
})

test('one more round lowers the loss but locks out the first cat on the blue seat', () => {
  const copy = portrait('阿橘', '蓝', -1, true, -8)
  assert.equal(samePixels([...fixed, copy]).size, 25)
  const second = train(start, fixed, 2)
  const third = train(second, fixed, 1)
  for (const [weights, loss, confidence] of [[second, '0.6586', '50.08'], [third, '0.6361', '49.83']]) {
    const score = evaluate(weights, fixed)
    assert.equal(score.correct, 24)
    assert.equal(score.loss.toFixed(4), loss)
    assert.equal((predict(weights, copy.input).probability * 100).toFixed(2), confidence)
  }
})

test('the two-input gate follows the loss downhill from either starting point', () => {
  for (let [r, b] of [[-2, 2], [2, 3]]) {
    for (let step = 0; step < 10; step++) {
      const { loss, dr, db } = landscape(fixed, r, b)
      checkSlope(dr, d => landscape(fixed, r + d, b).loss)
      checkSlope(db, d => landscape(fixed, r, b + d).loss)
      r -= 3 * dr
      b -= 3 * db
      assert.ok(landscape(fixed, r, b).loss < loss)
    }
  }
})

test('the same input nudge helps, disappears or hurts depending on the downstream weight', () => {
  for (const [connection, before, after] of [
    [1, '52.09', '52.40'], [0, '44.65', '44.65'], [-1, '37.44', '37.15'],
  ]) {
    const row = fixed[0]
    const t = traceB(row, connection)
    const trial = t.probe(0.1)
    assert.equal(t.before.hidden[1].toFixed(3), '0.453')
    assert.equal(trial.after.hidden[1].toFixed(3), '0.472')
    assert.equal((100 * t.before.probability).toFixed(2), before)
    assert.equal((100 * trial.after.probability).toFixed(2), after)
    assert.equal((t.incoming * 0.1).toFixed(5), connection === 1 ? '-0.00601' : connection ? '0.00785' : '0.00000')
    assert.equal(trial.change.toFixed(5), connection === 1 ? '-0.00601' : connection ? '0.00789' : '0.00000')
    const large = t.probe(1)
    if (connection) assert.ok(Math.abs(t.incoming - large.change) > Math.abs(t.incoming * 0.1 - trial.change))
    assert.deepEqual(t.probe(0.1), trial)
    const model = initial()
    model[fromB] *= connection
    checkSlope(t.incoming, d => {
      const m = model.slice()
      m[toB] += d
      return evaluate(m, [row]).loss
    })
    assert.ok(Math.abs(gradient(model, [row])[toB] - t.incoming) < 1e-12)
    assert.equal(t.incoming === 0, connection === 0)
    assert.notEqual(gradient(model, [row])[fromB], 0)
  }
})

test('a change to the output wire helps all 12 gingers and hurts the other 12 more', () => {
  const changes = fixed.map(row => compareB([row]).change)
  assert.ok(changes.slice(0, 12).every(x => x < 0))
  assert.ok(changes.slice(12).every(x => x > 0))
  assert.equal(compareB(fixed.slice(0, 12)).change.toFixed(5), '-0.00228')
  assert.equal(compareB(fixed.slice(12)).change.toFixed(5), '0.00276')
  assert.equal(compareB(fixed).after.toFixed(5), '0.70970')
  assert.ok(compareB(fixed).slope > 0)
})

test('the workbook changes the slope at the origin without changing the two-input gate', () => {
  for (const rows of [fixed, mixed]) {
    let p = landscape(rows, 0, 0)
    assert.equal(p.correct, 12)
    assert.equal(p.loss.toFixed(3), '0.693')
    for (let i = 0; i < 10; i++) {
      p = downhill(rows, p)
      assert.equal(p.correct, rows === fixed ? 24 : 12)
      if (i === 0) assert.equal(p.loss.toFixed(3), rows === fixed ? '0.567' : '0.693')
    }
    assert.equal(p.loss.toFixed(3), rows === fixed ? '0.180' : '0.693')
  }
  assert.equal(landscape(fixed, -1.9, 2).loss.toFixed(3), '1.441')
  assert.equal(landscape(fixed, -2, 2.1).loss.toFixed(3), '1.487')
})

test('giving each cat the other fixed seat reverses the first step', () => {
  const reversed = []
  for (const cat of ['阿橘', '芝麻']) for (const shift of [-1, 0, 1]) {
    for (const blink of [true, false]) for (const light of [-8, 8]) {
      reversed.push(portrait(cat, cat === '阿橘' ? '蓝' : '红', shift, blink, light))
    }
  }
  for (const [rows, red, blue] of [[fixed, '0.45', '-0.45'], [reversed, '-0.45', '0.45']]) {
    const first = downhill(rows, landscape(rows, 0, 0))
    assert.equal(first.red.toFixed(2), red)
    assert.equal(first.blue.toFixed(2), blue)
    assert.equal(first.correct, 24)
  }
})
