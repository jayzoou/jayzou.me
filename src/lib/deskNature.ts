export type Season = 'spring' | 'summer' | 'autumn' | 'winter'
export const growthStages = [
  { from: 1, id: 'sprout', label: '新芽' },
  { from: 6, id: 'leaves', label: '展叶' },
  { from: 12, id: 'vine', label: '垂藤' },
  { from: 18, id: 'bud', label: '花苞' },
  { from: 24, id: 'bloom', label: '开花' },
] as const
export type Growth = typeof growthStages[number]['id']

export const moonPhases = [
  'new', 'waxing-crescent', 'first-quarter', 'waxing-gibbous',
  'full', 'waning-gibbous', 'last-quarter', 'waning-crescent',
] as const

// Short phase-angle series from Meeus, Astronomical Algorithms, ch. 48.
// Use the instant relative to J2000, not the viewer's local calendar day.
const radians = Math.PI / 180
const sin = (degrees: number) => Math.sin(degrees * radians)
export function moonAt(now: number) {
  const days = (now - Date.UTC(2000, 0, 1, 12)) / 86_400_000
  const elongation = 297.8502 + 12.19074912 * days
  const sun = 357.5291 + .98560028 * days
  const moon = 134.9634 + 13.06499295 * days
  const angle = elongation + 6.289 * sin(moon) - 2.1 * sin(sun)
    + 1.274 * sin(2 * elongation - moon) + .658 * sin(2 * elongation)
    + .214 * sin(2 * moon) + .11 * sin(elongation)
  const degrees = (angle % 360 + 360) % 360
  // Keep the four principal phase names close to their actual shapes.
  const quarter = Math.round(degrees / 90)
  const index = Math.abs(degrees - quarter * 90) < 10 ? quarter * 2 : Math.floor(degrees / 90) * 2 + 1
  return { phase: moonPhases[index % 8], degrees, lit: (1 - Math.cos(degrees * radians)) / 2 }
}

export function deskNature(day: string, now: number) {
  // Leave the static room undated. An established plant fills the same space.
  if (!day) return { season: undefined, growth: growthStages[2], moon: undefined }
  const month = Number(day.slice(5, 7))
  const date = Number(day.slice(8))
  const season: Season = month < 3 || month === 12 ? 'winter'
    : month < 6 ? 'spring' : month < 9 ? 'summer' : 'autumn'
  const growth = growthStages.reduce<typeof growthStages[number]>((stage, next) => date >= next.from ? next : stage, growthStages[0])
  return { season, growth, moon: moonAt(now) }
}
