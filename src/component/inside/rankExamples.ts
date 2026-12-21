import { questions } from './evidence'

// Tiny, browser-only BM25 demonstration. The site's full index and Chinese
// segmentation stay on the server. Here we can show every candidate.
function pairs(text: string) {
  return text.matchAll(/(?=([\p{Script=Han}]{2}))/gu)
}

function terms(text: string) {
  return Array.from(pairs(text), match => match[1])
}

// Adjacent pairs can overlap. Paint their union without repeating a character.
export function hitRanges(text: string, hits: Set<string>) {
  const ranges: { start: number; end: number }[] = []
  for (const match of pairs(text)) {
    if (!hits.has(match[1])) continue
    const start = match.index
    const end = start + match[1].length
    const last = ranges.at(-1)
    if (last && last.end >= start) last.end = end
    else ranges.push({ start, end })
  }
  return ranges
}

export function rankExamples(query: string) {
  const docs = questions.map(chapter => ({ chapter, tokens: terms(chapter.heading + ' ' + chapter.quote) }))
  const average = docs.reduce((sum, doc) => sum + doc.tokens.length, 0) / docs.length
  const keywords = new Set(terms(query))
  const k = 1.2, b = .75
  return docs.map(({ chapter, tokens }) => {
    let score = 0
    const matches = new Set<string>()
    for (const term of keywords) {
      const count = tokens.filter(token => token === term).length
      if (!count) continue
      matches.add(term)
      const hits = docs.filter(doc => doc.tokens.includes(term)).length
      const weight = Math.log(1 + (docs.length - hits + .5) / (hits + .5))
      score += weight * count * (k + 1) / (count + k * (1 - b + b * tokens.length / average))
    }
    return { chapter, score, matches }
  }).sort((a, b) => b.score - a.score)
}
