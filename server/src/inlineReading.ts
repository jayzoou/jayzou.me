import type { ArticleSelection, Knowledge, Source } from '../../shared/ai/contracts.js'
import type { Reading } from './chatReference.js'
import { articleSource } from './knowledge.js'
import { sectionSearch } from './retrieval.js'

type Article = Knowledge['articles'][number]
type Block = NonNullable<Article['blocks']>[number]

// Match a quoted rule using the local discussion as well as the short question.
// Keep paragraphs of one quotation together, including the default before an exception.
function supportingQuotes(blocks: Block[], selected: Block, question: string) {
  const at = blocks.indexOf(selected)
  const nearby = blocks.slice(Math.max(0, at - 5), at + 2).filter(b => b.anchor === selected.anchor)
  const context = [question, ...nearby.map(b => b.text)].join('\n').toLowerCase()
  const groups = new Map<number, Block[]>()
  for (const block of blocks.slice(0, at)) {
    if (!block.quote || block.quote === selected.quote || block.anchor === selected.anchor) continue
    const group = groups.get(block.quote) ?? []
    group.push(block)
    groups.set(block.quote, group)
  }
  const scored = [...groups.values()].map(group => {
    const text = group.map(b => b.text).join('\n').toLowerCase()
    const words = new Set(Array.from(text.matchAll(/(?=(\p{Script=Han}{2}|[a-z]{3,}|\d+%))/gu), match => match[1]))
    const score = [...words].filter(word => word && context.includes(word)).length
    return { group, score }
  }).filter(hit => hit.score >= 2).sort((a, b) => b.score - a.score).slice(0, 2)
  const quotes = scored.map(hit => hit.group).sort((a, b) => (a[0] ? blocks.indexOf(a[0]) : 0) - (b[0] ? blocks.indexOf(b[0]) : 0))
  // The paragraph following a group of rules can name the objects being compared.
  const last = quotes.at(-1)?.at(-1)
  if (last && scored.length === 2) {
    const next = blocks[blocks.indexOf(last) + 1]
    if (next && !next.quote && next.anchor === last.anchor && next.id.startsWith('p')) quotes.push([next])
  }
  return quotes
}

// DOM offsets are UTF-16, half-open. Code line numbers are one-based and inclusive.
function boundary(text: string, index: number) {
  return index >= 0 && index <= text.length && !/[\uDC00-\uDFFF]/.test(text.charAt(index))
}

export function inlineReading(article: Article | undefined, version: string, selection: ArticleSelection, question: string): Reading | undefined {
  if (!article || selection.version !== version || article.path !== selection.path) return
  const section = article.sections.find(s => s.anchor === selection.anchor)
  if (!section) return
  const sources: Source[] = []
  const reading = { sources, selection, continued: true, comparison: false }
  if (selection.kind === 'section' || selection.kind === 'activity') {
    const activity = selection.kind === 'activity' && article.activities?.find(a => a.id === selection.id && a.anchor === selection.anchor)
    if (selection.kind === 'activity' && !activity) return
    const [hit] = sectionSearch({ version, articles: [{ ...article, sections: [section] }] }, question)
    sources.push({ ...(hit ?? articleSource(article, section)), version, activity: activity || undefined })
    return reading
  }
  const { block, start, end } = selection
  const blocks = article.blocks ?? []
  const matches = blocks.filter(b => b.id === block)
  const target = matches[0]
  if (!target || matches.length !== 1 || target.anchor !== section.anchor) return
  let remaining = 3000
  const add = (b: Block, from: number, to: number, excerpt: string, through?: string) => {
    if (!excerpt.trim() || excerpt.length > Math.min(1200, remaining) || sources.length >= 5) return
    const owner = article.sections.find(s => s.anchor === b.anchor)
    if (!owner) return
    sources.push({ ...articleSource(article, owner, excerpt), version, activity: undefined,
      position: { block: b.id, start: from, end: to, through } })
    remaining -= excerpt.length
  }
  const at = blocks.indexOf(target)
  const neighbor = [blocks[at - 1], blocks[at + 1]].find(b => b?.anchor === target.anchor && b.id.startsWith('p'))
  if (selection.kind === 'code') {
    const lines = target.text.split('\n')
    if (!block.startsWith('c') || start < 1 || end < start || end > lines.length || end - start >= 20) return
    const excerpt = lines.slice(start - 1, end).join('\n')
    if (!excerpt.trim() || excerpt.length > 800) return
    add(target, start, end, excerpt)
    const first = Math.max(1, start - 5), last = Math.min(lines.length, end + 7)
    if (first !== start || last !== end) add(target, first, last, lines.slice(first - 1, last).join('\n'))
  } else {
    if (!block.startsWith('p') || start >= end || end - start > 800
      || !boundary(target.text, start) || !boundary(target.text, end)) return
    const excerpt = target.text.slice(start, end)
    if (!excerpt.trim()) return
    add(target, start, end, excerpt)
  }
  if (neighbor) add(neighbor, 0, neighbor.text.length, neighbor.text)
  if (selection.kind === 'paragraph') {
    for (const group of supportingQuotes(blocks, target, question)) {
      const first = group[0], last = group.at(-1)
      if (!first || !last || group.some(b => b.anchor !== first.anchor || !b.id.startsWith('p'))) continue
      add(first, 0, last.text.length, group.map(b => b.text).join('\n'), last === first ? undefined : last.id)
    }
    if (target.text.length > end - start) add(target, 0, target.text.length, target.text)
  }
  return reading
}
