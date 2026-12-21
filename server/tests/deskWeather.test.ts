import assert from 'node:assert/strict'
import test from 'node:test'
import { createWeatherReader } from '../src/deskWeather.js'
import { validWeather } from '../../shared/deskWeather.js'

const noon = Date.parse('2026-12-21T12:00:00+08:00')
const minute = 60_000
function sample(at: number, code = 3, day = 1) {
  return Response.json({ current: { time: at / 1000, weather_code: code, is_day: day, temperature_2m: 16.4 } })
}

test('only requests the fixed Shenzhen grid point, coalesces requests and cools down failures', async () => {
  let now = noon
  let calls = 0
  const read = createWeatherReader(async input => {
    const url = new URL(String(input))
    assert.equal(url.origin, 'https://api.open-meteo.com')
    assert.equal(url.searchParams.get('latitude'), '22.5431')
    assert.equal(url.searchParams.get('longitude'), '114.0579')
    assert.equal(url.searchParams.get('current'), 'weather_code,is_day,temperature_2m')
    calls++
    if (calls === 2) throw Error('timeout')
    if (calls === 3) return new Response(null, { status: 429 })
    return sample(now)
  }, () => now)
  const result = { sky: 'overcast', at: noon, celsius: 16.4, daylight: true, stale: false }
  assert.deepEqual(await Promise.all([read(), read()]), [result, result])
  now += 14 * minute
  assert.deepEqual(await read(), result)
  assert.equal(calls, 1)
  now += minute
  assert.deepEqual(await read(), { ...result, stale: true })
  now += 2 * minute
  assert.equal((await read())?.stale, true)
  assert.equal(calls, 2)
  now = noon + 45 * minute
  assert.equal(await read(), undefined)
  now += 3 * minute
  assert.deepEqual(await read(), { ...result, at: now })
  assert.equal(calls, 4)
})

test('opening the page late in a weather slot does not add another 15 minutes of delay', async () => {
  let now = noon + 14 * minute
  let calls = 0
  const read = createWeatherReader(async () => ++calls === 1 ? sample(noon, 0) : sample(now, 63), () => now)
  assert.equal((await read())?.sky, 'clear')
  now += minute
  assert.equal((await read())?.sky, 'rain')
})

test('cloud cover, precipitation and night-time clear skies have distinct scenes', async () => {
  for (const [code, sky] of Object.entries({
    0: 'clear', 1: 'clear', 2: 'clouds', 3: 'overcast', 45: 'fog', 51: 'drizzle', 61: 'drizzle',
    63: 'rain', 66: 'rain', 67: 'showers', 71: 'snow', 77: 'snow', 82: 'showers', 86: 'snow', 95: 'storm', 99: 'storm',
  })) {
    const read = createWeatherReader(async () => sample(noon, Number(code), 0), () => noon)
    assert.deepEqual(await read(), { sky, at: noon, daylight: false, stale: false, celsius: 16.4 })
  }
})

test('bad or out-of-date data never fabricates a forecast', async () => {
  for (const response of [sample(noon, 777), sample(noon, 0, 2), sample(noon - 30 * minute), sample(noon + 2 * minute),
    Response.json({ current: {} }), new Response('not JSON')]) {
    const read = createWeatherReader(async () => response, () => noon)
    assert.equal(await read(), undefined)
  }
  const weather = { sky: 'clear', at: noon, celsius: 15, daylight: true, stale: false }
  assert.equal(validWeather({ ...weather, sky: 'constructor' }, noon), false)
  assert.equal(validWeather({ ...weather, celsius: null }, noon), false)
  assert.equal(validWeather(weather, noon + 45 * minute), false)
})
