import test from 'node:test'
import assert from 'node:assert/strict'
import { deskNature, moonAt } from '../src/lib/deskNature.ts'

test('season and hanging plant use the desk day and have an undated static fallback', () => {
  const state = date => deskNature(date, Date.parse(date + 'T21:00:00+08:00'))
  assert.equal(deskNature('', 0).moon, undefined)
  assert.equal(deskNature('', 0).season, undefined)
  for (const [day, season] of [
    ['2028-02-29', 'winter'], ['2028-03-01', 'spring'], ['2028-05-31', 'spring'], ['2028-06-01', 'summer'],
    ['2028-08-31', 'summer'], ['2028-09-01', 'autumn'], ['2028-11-30', 'autumn'], ['2028-12-01', 'winter'],
  ]) assert.equal(state(day).season, season, day)
  for (const [day, growth] of [
    ['2028-02-05', 'sprout'], ['2028-02-06', 'leaves'], ['2028-02-12', 'vine'], ['2028-02-18', 'bud'],
    ['2028-02-24', 'bloom'], ['2028-02-29', 'bloom'], ['2028-03-01', 'sprout'], ['2028-12-31', 'bloom'],
  ]) assert.equal(state(day).growth.id, growth, day)
})

// Independent UT reference times from https://eclipse.gsfc.nasa.gov/phase/phases2001.html
test('moon illumination agrees with published new, quarter and full moons across years', () => {
  for (const [instant, phase, lit] of [
    ['2026-02-17T12:01Z', 'new', 0], ['2026-09-26T16:49Z', 'full', 1],
    ['2026-12-09T00:52Z', 'new', 0], ['2026-12-17T05:43Z', 'first-quarter', .5],
    ['2026-12-24T01:28Z', 'full', 1], ['2026-12-30T18:59Z', 'last-quarter', .5],
    ['2027-01-15T20:34Z', 'first-quarter', .5], ['2027-09-15T23:04Z', 'full', 1],
  ]) {
    const result = moonAt(Date.parse(instant))
    assert.equal(result.phase, phase, instant)
    assert.ok(Math.abs(result.lit - lit) < .01, instant)
  }
  assert.equal(moonAt(Date.parse('2026-12-13T21:00+08:00')).phase, 'waxing-crescent')
  assert.equal(moonAt(Date.parse('2026-12-27T21:00+08:00')).phase, 'waning-gibbous')
})
