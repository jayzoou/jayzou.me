import { z } from 'zod'
import { refreshWeather, retryWeather, validWeather, weatherDelay, type DeskWeather, type Sky } from '../../shared/deskWeather.js'

// A fixed Shenzhen grid point. Never use the requester's location or headers.
const city = { latitude: '22.5431', longitude: '114.0579' }
const url = 'https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({
  ...city, current: 'weather_code,is_day,temperature_2m', timeformat: 'unixtime', forecast_days: '1',
})
const current = z.object({
  time: z.number().int(), weather_code: z.number().int(), is_day: z.union([z.literal(0), z.literal(1)]), temperature_2m: z.number(),
})

// Open-Meteo WMO codes. Hail and freezing rain should never put snow on the sill.
function scene(code: number): Sky | undefined {
  if (code === 0 || code === 1) return 'clear'
  if (code === 2) return 'clouds'
  if (code === 3) return 'overcast'
  if (code === 45 || code === 48) return 'fog'
  if ([51, 53, 55, 56, 57, 61, 80].includes(code)) return 'drizzle'
  if ([63, 66, 81].includes(code)) return 'rain'
  if ([65, 67, 82].includes(code)) return 'showers'
  if ([95, 96, 97, 99].includes(code)) return 'storm'
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'snow'
}

export function createWeatherReader(request = fetch, clock = Date.now) {
  let cache: DeskWeather | undefined
  let next = 0
  let pending: Promise<void> | undefined

  async function update() {
    try {
      const response = await request(url, { signal: AbortSignal.timeout(5000), redirect: 'error' })
      if (!response.ok) throw Error('Weather unavailable')
      const data = z.object({ current }).parse(await response.json()).current
      const weather = { sky: scene(data.weather_code), at: data.time * 1000, daylight: data.is_day === 1,
        celsius: data.temperature_2m, stale: false }
      const now = clock()
      if (!validWeather(weather, now) || now - weather.at >= refreshWeather * 2 || (cache && weather.at < cache.at)) {
        throw Error('Invalid weather')
      }
      cache = weather
      next = now + weatherDelay(weather, now)
    } catch {
      if (cache) cache = { ...cache, stale: true }
      next = clock() + retryWeather
    }
  }

  return async function read() {
    if (clock() >= next) {
      pending ??= update().finally(() => { pending = undefined })
      await pending
    }
    return validWeather(cache, clock()) ? cache : undefined
  }
}
