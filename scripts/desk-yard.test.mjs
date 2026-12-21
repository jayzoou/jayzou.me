import test from 'node:test'
import assert from 'node:assert/strict'
import { deskCalendar } from '../src/lib/deskCalendar.ts'
import { nextGame, yardScene } from '../src/lib/deskYard.ts'

test('weekends and public holidays open the yard, but makeup days and personal occasions do not', () => {
  const light = date => ({ calendar: deskCalendar(date), night: false })
  assert.equal(yardScene(light('2026-06-26')), undefined)
  assert.equal(yardScene(light('2026-06-27')), 'sun')
  assert.equal(yardScene(light('2027-01-31')), undefined)
  assert.equal(yardScene(light('2027-02-06')), 'sun')
  assert.equal(yardScene(light('2027-02-08')), 'sun')
  assert.equal(yardScene(light('2026-10-05')), 'sun')
  assert.equal(yardScene(light('2026-10-08')), undefined)
  assert.equal(yardScene(light('2026-12-25')), undefined)
  assert.equal(yardScene(light('2027-02-17')), undefined)
  assert.equal(yardScene(light('2027-03-30')), undefined)
})

test('the lawn has four games, quieter light rules out butterflies and a wet porch only has the ball', t => {
  const day = { calendar: deskCalendar('2026-06-27'), night: false }
  const sun = yardScene(day, 'clear')
  const night = yardScene({ ...day, night: true }, 'clear')
  const porch = yardScene(day, 'drizzle')
  for (const sky of ['rain', 'showers', 'storm', 'snow']) assert.equal(yardScene(day, sky), undefined)
  for (const sky of ['fog', 'overcast']) assert.equal(yardScene(day, sky), night)
  let draw = 0
  t.mock.method(Math, 'random', () => draw)
  const daytime = new Set()
  const evening = new Set()
  for (const sample of [.01, .33, .45, .57, .75, .99]) {
    draw = sample
    const game = nextGame(sun)
    daytime.add(game)
    evening.add(nextGame(night))
    assert.notEqual(nextGame(sun, game), game)
    assert.equal(nextGame(porch), 'ball')
  }
  assert.deepEqual(daytime, new Set(['ball', 'leaf', 'catch', 'roll']))
  assert.deepEqual(evening, new Set(['ball', 'leaf', 'roll']))
})
