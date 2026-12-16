// Scores are weighted matches of synonym groups, not occurrences or probabilities.
export const weights = { title: 12, description: 5, heading: 4, body: 2 }
export const sourceLimit = 3

export function threshold(best: number) {
  return Math.max(2, best / 8)
}

export function qualifies(item: { score: number; related: boolean }, cutoff: number) {
  return item.score >= cutoff || (item.related && item.score >= 2)
}
