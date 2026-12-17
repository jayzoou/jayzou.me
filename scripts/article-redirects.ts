import { designChapters, jsChapters } from '../shared/ai/chapters.ts'
import { getCategory } from '../src/content/catalog.ts'
import { grammarRedirects } from './grammar-redirects.ts'

export const articleRedirects = new Map(grammarRedirects)
const algorithm = getCategory('algorithm').path
articleRedirects.set(algorithm + '/frequency_count', algorithm + '/algorithm_analysis/#heading-30')
articleRedirects.set(algorithm + '/asymptotic_notation', algorithm + '/algorithm_analysis/#heading-31')

const vue = getCategory('vue').path
for (const [slug, chapter] of Object.entries({
  design_thinking: 1, reactive: 2, compiler: 3, runtime: 4, component: 6, ssr: 7,
})) {
  articleRedirects.set(vue + '/' + slug, vue + '/#heading-' + chapter)
}

const design = getCategory('design_patterns').path
for (const { slug, id } of designChapters) articleRedirects.set(design + '/' + slug, design + '/#heading-' + id)

const js = getCategory('js_core').path
for (const { slug, id } of jsChapters) articleRedirects.set(js + '/' + slug, js + '/#heading-' + id)

// Fragments never reach the HTTP server. Resolve the previous article's local IDs
// in the compatibility document, with a static chapter fallback for script-free visits.
const oldSections: Record<string, Record<string, number>> = {
  frequency_count: { 1: 1, 2: 1, 3: 6, 4: 34, 5: 35, 6: 31, 7: 34 },
  asymptotic_notation: { 1: 36, 2: 31, 'growth-chart': 32, 3: 32, 4: 36, 5: 22 },
  proxy: { 12: 5 },
  decorator: { 11: 5 },
  scope: { 7: 17, hoist: 17 },
  closure: { 4: 9, 8: 9, 9: 9, 5: 15, 6: 15, 7: 15, 12: 12, 15: 9 },
  this: { 8: 19, 9: 19, 10: 19, 11: 19, 12: 19, 13: 19 },
  prototype: { 8: 18, 10: 10, 13: 10, 11: 18, 12: 18 },
  promise: { 16: 16, 14: 16, chain: 16, 9: 11, 10: 11, 11: 11, 12: 13, 13: 13 },
  event_loop: { 6: 8, 7: 8, 8: 8, 9: 14, 10: 14, 11: 14, 12: 14, 13: 14, 14: 14 },
}

export function migrationScript(from: string, to: string) {
  if (![design, js, algorithm].some(path => from.startsWith(path + '/'))) return ''
  const sections = oldSections[from.slice(from.lastIndexOf('/') + 1)] ?? {}
  return `<script>
const next = new URL(${JSON.stringify(to)}, location.origin)
const chapter = ${JSON.stringify(sections)}[location.hash.slice(1).replace(/^heading-/, '')]
if (typeof chapter === 'number') next.hash = 'heading-' + chapter
next.search = location.search
location.replace(next.href)
</script>`
}
