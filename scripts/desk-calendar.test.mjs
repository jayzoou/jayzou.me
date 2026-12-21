import test from 'node:test'
import assert from 'node:assert/strict'
import { deskCalendar } from '../src/lib/deskCalendar.ts'

test('an official makeup Saturday or Sunday stays in work clothes', () => {
  for (const date of ['2025-01-26', '2025-02-08', '2025-04-27', '2025-09-28', '2025-10-11',
    '2026-01-04', '2026-02-14', '2026-02-28', '2026-05-09', '2026-09-20', '2026-10-10',
    '2027-01-31', '2027-02-14', '2027-05-08', '2027-09-26', '2027-10-09']) {
    const day = deskCalendar(date)
    assert.equal(day.kind, 'makeup', date)
    assert.equal(day.casual, false, date)
    assert.deepEqual(day.festivals, [], date)
  }
  assert.equal(deskCalendar('2027-01-30').casual, true)
  assert.equal(deskCalendar('2027-02-01').kind, 'weekday')
})

test('all seven festivals follow the annual public holiday ranges, including cross-month breaks', () => {
  for (const [year, total, makeup] of [[2025, 28, 5], [2026, 33, 6], [2027, 29, 5]]) {
    const days = Array.from({ length: 365 }, (_, offset) => deskCalendar(new Date(Date.UTC(year, 0, 1 + offset)).toISOString().slice(0, 10)))
    assert.equal(days.filter(day => day.kind === 'holiday').length, total)
    assert.equal(days.filter(day => day.kind === 'makeup').length, makeup)
    assert.equal(new Set(days.flatMap(day => day.festivals)).size, 7)
  }
  assert.deepEqual(deskCalendar('2025-02-04').festivals, ['spring'])
  assert.deepEqual(deskCalendar('2025-06-02').festivals, ['dragon'])
  assert.deepEqual(deskCalendar('2025-10-06').festivals, ['national', 'moon'])
  assert.deepEqual(deskCalendar('2027-02-05').festivals, ['spring'])
  assert.deepEqual(deskCalendar('2027-02-13').festivals, ['spring'])
  assert.deepEqual(deskCalendar('2027-06-10').festivals, [])
  assert.deepEqual(deskCalendar('2027-09-15').festivals, ['moon'])
})

test('special dates coexist with holidays, including the birthday on Lunar New Year', () => {
  assert.equal(deskCalendar('2026-02-17').special, 'birthday')
  assert.deepEqual(deskCalendar('2026-02-17').festivals, ['spring'])
  assert.equal(deskCalendar('2026-12-25').special, 'christmas')
  assert.equal(deskCalendar('2025-03-30').special, undefined)
  assert.equal(deskCalendar('2026-03-30').years, 1)
  assert.equal(deskCalendar('2027-03-30').years, 2)
  assert.equal(deskCalendar('2027-03-31').special, undefined)
  assert.equal(deskCalendar('2027-12-25').casual, true)
})

test('unscheduled years never inherit another year’s adjusted weekends', () => {
  assert.equal(deskCalendar('2028-01-30').scheduled, false)
  assert.equal(deskCalendar('2028-01-30').kind, 'weekend')
  assert.deepEqual(deskCalendar('2028-10-03').festivals, ['national', 'moon'])
  assert.deepEqual(deskCalendar('2030-02-03').festivals, ['spring'])
  assert.equal(deskCalendar('2032-03-30').years, 7)
  assert.equal(deskCalendar('').kind, 'weekday')
})
