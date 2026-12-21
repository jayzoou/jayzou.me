import type { Sky } from '../../shared/deskWeather'
import { deskCalendar } from './deskCalendar'
import { deskNature } from './deskNature'

export function rainy(sky?: Sky) {
  return sky === 'drizzle' || sky === 'rain' || sky === 'showers' || sky === 'storm'
}

// Beijing civil time. The window, work lamp and yawn share one clock.
export const deskClock = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})

export const periods = [
  { from: 0, id: 'midnight', label: '凌晨' },
  { from: 5, id: 'dawn', label: '清晨' },
  { from: 7, id: 'morning', label: '上午' },
  { from: 11, id: 'noon', label: '正午' },
  { from: 14, id: 'afternoon', label: '午后' },
  { from: 17, id: 'sunset', label: '黄昏' },
  { from: 19, id: 'evening', label: '入夜' },
  { from: 22, id: 'late', label: '深夜' },
] as const

export type Period = typeof periods[number]['id']

export function deskEnvironment(now: number, working: boolean, daylight?: boolean) {
  // Static markup and the first render have no client clock yet.
  const [day, timeText] = now ? deskClock.format(now).split(' ') : ['', '12:00']
  const [hour, minute] = timeText.split(':').map(Number)
  const period = periods.reduce<typeof periods[number]>((current, slot) => slot.from <= hour ? slot : current, periods[0])
  // Near sunrise and sunset use the provider's local day/night flag when available.
  const night = daylight === undefined ? hour < 5 || hour >= 19 : !daylight
  const time = hour + minute / 60
  const progress = Math.min(1, Math.max(0, night ? (time < 12 ? time + 5 : time - 19) / 10 : (time - 5) / 14))
  return {
    period: period.id, night, calendar: deskCalendar(day),
    ...deskNature(day, now),
    // Keep both tips of a crescent inside the right pane, clear of the skyline.
    orbX: (night ? 117 : 115) + (night ? 8 : 12) * Math.sin((progress - .5) * Math.PI),
    orbY: (night ? 3 : 15) - (night ? 4 : 14) * Math.sin(progress * Math.PI),
    lamp: working && (hour >= 22 || hour < 6),
    yawn: working && hour < 6,
  }
}

export type DeskEnvironment = ReturnType<typeof deskEnvironment>
