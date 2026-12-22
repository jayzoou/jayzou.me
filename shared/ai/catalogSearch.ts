import type { Knowledge } from './contracts.js'
import { searchKey } from './ranking.js'

type Entry = {
  title: string
  description: string
  aliases?: readonly string[]
  catalog?: Knowledge['articles'][number]['catalog']
}

// The website displays articles before interactive works. Equal scores retain catalog order.
export function catalogMatches<T>(rows: readonly T[], query: string, describe: (row: T) => Entry) {
  const terms = query.normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean)
  if (!terms.length) return []
  const phrase = terms.join('')
  const identifiers = terms.filter(term => /^[a-z][a-z0-9]*$/.test(term))

  return rows.flatMap(row => {
    const { title, description, aliases, catalog } = describe(row)
    if (!catalog) return []
    const names = [catalog.part, ...(aliases ?? [])].map(name => searchKey(name ?? ''))
    const fields = [description, ...catalog.fields]
    const key = searchKey(title)
    const text = [key, ...names, ...fields.map(searchKey)].join(' ')
    if (!terms.every(term => text.includes(term))) return []
    const titleMatch = key === phrase ? 3 : key.includes(phrase) ? 2 : terms.every(term => key.includes(term)) ? 1 : 0
    // Preserve word boundaries for identifiers such as Agent vs AGENTS.md.
    const words = identifiers.length
      ? [title, catalog.part, ...(aliases ?? []), ...fields].join(' ').normalize('NFKC').toLowerCase().match(/[a-z0-9]+/g)
      : undefined
    const exactTerms = identifiers.filter(term => words?.includes(term)).length
    const target = catalog.searchTarget && terms.includes(searchKey(catalog.searchTarget.term)) ? catalog.searchTarget : undefined
    return [{ row, target, work: Number(catalog.work), titleMatch, named: Number(names.includes(phrase)), exactTerms }]
  }).sort((a, b) => a.work - b.work || b.titleMatch - a.titleMatch || b.named - a.named || b.exactTerms - a.exactTerms)
}
