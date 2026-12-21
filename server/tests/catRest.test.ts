import assert from 'node:assert/strict'
import test from 'node:test'
import { createRestReader } from '../src/catRest.js'

test('only consecutive quiet samples advance the cat, never a long pause or a failed probe', async () => {
  let now = 0
  let still = true
  let broken = false
  const cat = createRestReader(async () => {
    if (broken) throw Error('unavailable')
    return still
  }, () => now, () => 0)
  const observe = async (seconds: number) => {
    for (let i = 0; i < seconds; i += 5) {
      now += 5000
      await cat.read()
    }
    return cat.read()
  }
  assert.equal(await cat.read(), undefined)
  assert.equal(await observe(100), 'stretch')
  assert.equal(await observe(210), 'yarn')
  now += 8 * 3600_000
  assert.equal(await cat.read(), undefined)
  assert.equal(await observe(910), 'nap')
  broken = true
  assert.equal(await observe(5), undefined)
  broken = false
  assert.equal(await observe(10), undefined)
  assert.equal(await observe(100), 'stretch')
  still = false
  assert.equal(await observe(5), undefined)
  still = true
  assert.equal(await observe(310), 'yarn')
  assert.equal(await cat.read(true), undefined)
  assert.equal(await observe(5), undefined)
  await observe(910)
  cat.reset()
  assert.equal(await cat.read(), undefined)
  await observe(100)
  now -= 3600_000
  assert.equal(await cat.read(), undefined)
})

test('readers share a probe and separate quiet periods can have different rhythms', async () => {
  let now = 0
  let probes = 0
  let jitter = 0
  const cat = createRestReader(async () => { probes++; return true }, () => now, () => jitter)
  await Promise.all([cat.read(), cat.read(), cat.read()])
  assert.equal(probes, 1)
  async function twoMinutes() {
    for (let i = 0; i < 24; i++) {
      now += 5000
      await cat.read()
    }
    return cat.read()
  }
  assert.equal(await twoMinutes(), 'stretch')
  cat.reset()
  jitter = .9
  assert.equal(await twoMinutes(), undefined)
})
