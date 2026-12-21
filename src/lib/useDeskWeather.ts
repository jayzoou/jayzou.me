import { useEffect, useState } from 'react'
import { maxWeatherAge, validWeather, weatherDelay, weatherPath, type DeskWeather } from '../../shared/deskWeather'
import { apiUrl } from './apiUrl'

// undefined while loading, null when the room should use its ordinary time-based view.
export function useDeskWeather(enabled: boolean) {
  const [result, setResult] = useState<DeskWeather | null>()
  useEffect(() => {
    if (!enabled) {
      setResult(undefined)
      return
    }
    let current: AbortController | undefined
    let timer: number | undefined
    let previous: DeskWeather | undefined
    function stop() {
      window.clearTimeout(timer)
      current?.abort()
    }
    async function load() {
      stop()
      if (document.hidden) return
      if (previous && !validWeather(previous, Date.now())) {
        previous = undefined
        setResult(null)
      }
      const controller = new AbortController()
      current = controller
      const timeout = window.setTimeout(() => controller.abort(), 8000)
      let data: unknown
      try {
        const response = await fetch(apiUrl(weatherPath), {
          signal: controller.signal, credentials: 'omit', cache: 'no-store',
        })
        if (response.ok && response.status !== 204) data = await response.json()
      } catch {
        // The desk remains usable when the weather service is unreachable.
      } finally {
        window.clearTimeout(timeout)
      }
      if (current !== controller) return
      const now = Date.now()
      if (validWeather(data, now)) previous = data
      else if (validWeather(previous, now)) previous = { ...previous, stale: true }
      else previous = undefined
      setResult(previous ?? null)
      const delay = weatherDelay(previous, now)
      timer = window.setTimeout(load, previous ? Math.min(previous.at + maxWeatherAge - now, delay) : delay)
    }
    function resume() {
      stop()
      current = undefined
      if (!document.hidden) void load()
    }
    resume()
    document.addEventListener('visibilitychange', resume)
    window.addEventListener('online', resume)
    return () => {
      stop()
      current = undefined
      document.removeEventListener('visibilitychange', resume)
      window.removeEventListener('online', resume)
    }
  }, [enabled])
  return enabled ? result : undefined
}
