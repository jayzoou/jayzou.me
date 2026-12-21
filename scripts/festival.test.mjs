import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bestFrom, branch, itineraries, program, score } from '../src/lib/lab/festival.ts'

test('a ticket ending at 15:00 still allows the 15:00 show, and undo restores all choices', () => {
  const afterPlay = branch([true])
  assert.deepEqual(afterPlay.remaining.map(x => x.name), ['杂技', '摇滚'])
  assert.equal(itineraries(afterPlay.remaining).length, 4)
  assert.deepEqual(branch([false, true]).remaining, branch([false, false]).remaining)
  assert.equal(itineraries(branch([false, true]).remaining).length, 10)
  assert.deepEqual(branch([]).remaining, program)
})

test('backtracking produces every valid schedule exactly once, including the empty schedule', () => {
  const options = itineraries(program)
  assert.equal(options.length, 24)
  assert.equal(new Set(options.map(option => option.map(show => show.name).join())).size, 24)
  assert.ok(options.some(list => !list.length))
  assert.equal(Math.max(...options.map(plan => plan.length)), 4)
  assert.deepEqual(options.filter(plan => plan.length === 4).map(score), [14])
  assert.deepEqual(options.filter(plan => score(plan) === 17).map(plan => plan.map(s => s.name)), [['魔术', '民谣', '摇滚']])
})

test('every remaining score matches a separate exhaustive search, including changed points and ties', () => {
  for (const points of [6, 7, 8]) {
    const shows = program.map(show => show.name === '民谣' ? { ...show, points } : show)
    const rows = bestFrom(shows)
    assert.deepEqual([rows[0].take, rows[0].skip], [16, points + 9])
    for (let start = 0; start < shows.length; start++) {
      const suffix = shows.slice(start)
      const totals = []
      for (let mask = 0; mask < 2 ** suffix.length; mask++) {
        const plan = suffix.filter((_, i) => mask & (1 << i))
        if (plan.every((show, i) => !i || plan[i - 1].end <= show.start)) totals.push(score(plan))
      }
      assert.equal(rows[start].best, Math.max(...totals))
      assert.deepEqual(itineraries(suffix).map(score).sort(), totals.sort())
    }
  }
})
