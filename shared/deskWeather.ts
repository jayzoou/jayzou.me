export const weatherPath = '/api/desk-weather'
export const refreshWeather = 15 * 60_000
export const retryWeather = 3 * 60_000
export const maxWeatherAge = 45 * 60_000

export const skyNames = {
  clear: '晴', clouds: '多云', overcast: '阴', fog: '雾', drizzle: '小雨', rain: '下雨', showers: '大雨', storm: '雷雨', snow: '飘雪',
}
export type Sky = keyof typeof skyNames
export interface DeskWeather {
  sky: Sky
  at: number
  daylight: boolean
  celsius: number
  stale: boolean
}

// Align clients with the source's quarter-hour slots. A new tab may receive
// a cached sample just before the next one becomes available.
export function weatherDelay(weather: DeskWeather | undefined, now: number) {
  if (!weather || weather.stale) return retryWeather
  const remaining = weather.at + refreshWeather - now
  return remaining > 0 ? remaining : retryWeather
}

export function validWeather(value: unknown, now: number): value is DeskWeather {
  return !!value && typeof value === 'object'
    && 'sky' in value && typeof value.sky === 'string' && Object.prototype.hasOwnProperty.call(skyNames, value.sky)
    && 'at' in value && typeof value.at === 'number' && Number.isSafeInteger(value.at)
    && value.at <= now + 60_000 && now - value.at < maxWeatherAge
    && 'daylight' in value && typeof value.daylight === 'boolean'
    && 'celsius' in value && typeof value.celsius === 'number' && value.celsius >= -80 && value.celsius <= 65
    && 'stale' in value && typeof value.stale === 'boolean'
}
