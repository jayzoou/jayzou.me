import type { Sky } from '../../shared/deskWeather'
import type { DeskEnvironment } from './deskEnvironment'

export type Yard = 'sun' | 'quiet' | 'porch'

export function yardScene(light: DeskEnvironment, sky?: Sky): Yard | undefined {
  const { kind } = light.calendar
  if (kind !== 'weekend' && kind !== 'holiday') return
  if (sky === 'rain' || sky === 'showers' || sky === 'storm' || sky === 'snow') return
  if (sky === 'drizzle') return 'porch'
  return light.night || sky === 'overcast' || sky === 'fog' ? 'quiet' : 'sun'
}

export const yardDuration = { ball: 5000, leaf: 4600, catch: 4900, roll: 6000, chase: 4000 }
export type YardAction = keyof typeof yardDuration
export type YardPlay = { action?: YardAction; from?: number }

const weights = { ball: 40, leaf: 25, catch: 20, roll: 15 }
const games = Object.keys(weights) as (keyof typeof weights)[]

export function canPlay(yard: Yard, game: YardAction) {
  if (game === 'ball' || game === 'chase') return true
  return yard !== 'porch' && (game !== 'catch' || yard === 'sun')
}

export function nextGame(yard: Yard, last?: YardAction) {
  if (yard === 'porch') return 'ball'
  const choices = games.filter(game => game !== last && canPlay(yard, game))
  let pick = Math.random() * choices.reduce((total, game) => total + weights[game], 0)
  return choices.find(game => (pick -= weights[game]) < 0) ?? 'ball'
}
