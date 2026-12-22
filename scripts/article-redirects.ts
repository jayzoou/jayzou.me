import { jsChapters, jsPath } from '../shared/ai/chapters.ts'
import { grammarRedirects } from './grammar-redirects.ts'

export const articleRedirects = new Map(grammarRedirects)
const algorithm = '/posts/algorithm'
const design = '/posts/design_patterns'
export const retiredArticles = [
  design,
  ...['adapter', 'proxy', 'strategy', 'decorator', 'factory', 'singleton', 'observer', 'iterator']
    .map(slug => design + '/' + slug),
  ...['algorithm_analysis', 'hash', 'array', 'sliding_window', 'stack_base', 'stack_practice', 'chain',
    'stack_advanced', 'monotonic_queue', 'recursion', 'tree_binary', 'heap', 'divide-and-conquer',
    'frequency_count', 'asymptotic_notation'].map(slug => algorithm + '/' + slug),
]

const vue = '/posts/vue'
for (const [slug, chapter] of Object.entries({
  design_thinking: 1, reactive: 2, compiler: 3, runtime: 4, component: 6, ssr: 7,
})) {
  articleRedirects.set(vue + '/' + slug, vue + '/#heading-' + chapter)
}

for (const [slug, heading] of Object.entries({ greedy: 1, backtracking: 4, 'dynamic-programming': 7 })) {
  articleRedirects.set(algorithm + '/' + slug, algorithm + '/#heading-' + heading)
}

for (const { slug, id } of jsChapters) articleRedirects.set(jsPath + '/' + slug, jsPath + '/#heading-' + id)

// Fragments never reach the HTTP server. Resolve the previous article's local IDs
// in the compatibility document, with a static chapter fallback for script-free visits.
const oldSections: Record<string, Record<string, number>> = {
  greedy: { 1: 1, 2: 2, 3: 3 },
  backtracking: { 1: 4, 2: 5, 3: 6 },
  'dynamic-programming': { 1: 7, 2: 8, 3: 9, 4: 10 },
  scope: { 7: 17, hoist: 17 },
  closure: { 4: 9, 8: 9, 9: 9, 5: 15, 6: 15, 7: 15, 12: 12, 15: 9 },
  this: { 8: 19, 9: 19, 10: 19, 11: 19, 12: 19, 13: 19 },
  prototype: { 8: 18, 10: 10, 13: 10, 11: 18, 12: 18 },
  promise: { 16: 16, 14: 16, chain: 16, 9: 11, 10: 11, 11: 11, 12: 13, 13: 13 },
  event_loop: { 6: 8, 7: 8, 8: 8, 9: 14, 10: 14, 11: 14, 12: 14, 13: 14, 14: 14 },
}

export function migrationScript(from: string, to: string) {
  if (![jsPath, algorithm, vue].some(path => from.startsWith(path + '/'))) return ''
  const sections = oldSections[from.slice(from.lastIndexOf('/') + 1)] ?? {}
  return `<script>
const next = new URL(${JSON.stringify(to)}, location.origin)
const chapter = ${JSON.stringify(sections)}[location.hash.slice(1).replace(/^heading-/, '')]
if (typeof chapter === 'number') next.hash = 'heading-' + chapter
next.search = location.search
location.replace(next.href)
</script>`
}
