import type { DailyMood } from '../../shared/activity'
import { catMoods, type CatMood, type WorkMood } from '../content/catMood'
import { isPrivateChat } from './ai/chatPrivacy'
import { deskClock } from './deskEnvironment'

interface Rotation {
  day: string
  last?: CatMood
  seen: Partial<Record<CatMood, number[]>>
}

const key = 'jay-desk-lines-v1'
let privateRotation: Rotation | undefined
let fallback: Rotation | undefined

function restore(raw: string | null, day: string): Rotation {
  const result: Rotation = { day, seen: {} }
  const data: unknown = raw && JSON.parse(raw)
  if (!data || typeof data !== 'object' || !('day' in data) || data.day !== day
    || !('seen' in data) || !data.seen || typeof data.seen !== 'object') return result
  for (const mood of Object.keys(catMoods) as CatMood[]) {
    const indices: unknown = Reflect.get(data.seen, mood)
    const size = catMoods[mood].lines.length
    if (Array.isArray(indices) && indices.length <= size
      && indices.every(i => Number.isInteger(i) && i >= 0 && i < size)) {
      result.seen[mood] = indices
      if ('last' in data && data.last === mood) result.last = mood
    }
  }
  return result
}

function load(day: string, privateMode: boolean): Rotation {
  if (privateMode) return privateRotation?.day === day ? privateRotation : { day, seen: {} }
  if (fallback?.day === day) return fallback
  try { return restore(localStorage.getItem(key), day) }
  catch { return { day, seen: {} } }
}

// Called only when the bubble opens. Skipping a visit must not consume a line.
export function nextGreeting(daily?: DailyMood, work?: WorkMood) {
  const first = daily ?? work
  if (!first) return
  const privateMode = isPrivateChat()
  const rotation = load(deskClock.format(Date.now()).split(' ')[0], privateMode)
  const mood = work && rotation.last === daily ? work : first
  const { lines, action } = catMoods[mood]
  const seen = rotation.seen[mood] ?? []
  const restart = seen.length === lines.length
  // At the start of a new round, exclude just the previous round's last line.
  const skip = restart ? seen.slice(-1) : seen
  const options = lines.map((_, i) => i).filter(i => !skip.includes(i))
  const index = options[Math.floor(Math.random() * options.length)] ?? 0
  rotation.seen[mood] = restart ? [index] : [...seen, index]
  rotation.last = mood
  if (privateMode) privateRotation = rotation
  else {
    try { localStorage.setItem(key, JSON.stringify(rotation)) }
    catch { fallback = rotation }
  }
  return { mood, action, line: lines[index] }
}
