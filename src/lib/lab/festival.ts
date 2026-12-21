// Times are half-hour steps from 13:00. Finishing at the next start is allowed.
export interface Show {
  name: string
  start: number
  end: number
  points: number
}

export const program: readonly Show[] = [
  { name: '话剧', start: 0, end: 4, points: 9 },
  { name: '魔术', start: 1, end: 2, points: 4 },
  { name: '相声', start: 2, end: 4, points: 3 },
  { name: '民谣', start: 3, end: 6, points: 8 },
  { name: '杂技', start: 4, end: 6, points: 2 },
  { name: '摇滚', start: 6, end: 8, points: 5 },
]

export function overlaps(a: Show, b: Show) {
  return a.start < b.end && b.start < a.end
}

export function score(shows: readonly Show[]) {
  return shows.reduce((sum, show) => sum + show.points, 0)
}

// Replay only explicit decisions. Going back restores the skipped shows too.
export function branch(choices: readonly boolean[]) {
  const tickets: Show[] = []
  let remaining = program
  for (const take of choices) {
    const [first, ...rest] = remaining
    if (take) tickets.push(first)
    remaining = take ? rest.filter(show => !overlaps(show, first)) : rest
  }
  return { tickets, remaining }
}

// The tiny example can actually enumerate each itinerary, including the empty one.
export function itineraries(remaining: readonly Show[]): Show[][] {
  const [first, ...rest] = remaining
  if (!first) return [[]]
  const withFirst = itineraries(rest.filter(show => !overlaps(first, show)))
  return [...withFirst.map(tail => [first, ...tail]), ...itineraries(rest)]
}

// Each entry stores only the points still available from this row onward.
export function bestFrom(shows: readonly Show[]) {
  const rows: { show: Show; next: number; take: number; skip: number; best: number }[] = []
  for (let i = shows.length - 1; i >= 0; i--) {
    const show = shows[i]
    let next = i + 1
    while (next < shows.length && shows[next].start < show.end) next++
    const take = show.points + (rows[next]?.best ?? 0)
    const skip = rows[i + 1]?.best ?? 0
    rows[i] = { show, next, take, skip, best: Math.max(take, skip) }
  }
  return rows
}
