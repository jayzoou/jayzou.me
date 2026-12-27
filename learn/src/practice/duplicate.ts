import type { Row } from './store'
export const normalize = (s: string) => s.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ')
function pairs(s: string) {
  const t = normalize(s).replace(/[\s\p{P}]/gu, '')
  return new Set(Array.from({ length: Math.max(0, t.length - 1) }, (_, i) => t.slice(i, i + 2)))
}
export function inspectTitles(text: string, rows: Row[]) {
  const seen = new Map(rows.map((r) => [normalize(r.title), r.title]))
  const candidates = rows.map((r) => ({ title: r.title, grams: pairs(r.title) }))
  const titles = text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
  return titles.slice(0, 31).map((title, i) => {
    const key = normalize(title)
    const exact = seen.get(key)
    const grams = pairs(title)
    const possible =
      !exact && grams.size >= 5
        ? candidates.find((r) => {
            const common = [...grams].filter((item) => r.grams.has(item)).length
            return (2 * common) / (grams.size + r.grams.size) >= 0.8
          })?.title
        : undefined
    if (!exact) {
      seen.set(key, title)
      candidates.push({ title, grams })
    }
    return { title, exact, possible, id: i + '.' + title }
  })
}
