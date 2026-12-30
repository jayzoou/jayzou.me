import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { env } from '@huggingface/transformers'
import { KnowledgeStore, articleSource, loadKnowledgeIndex, versionedSource } from '../../server/src/knowledge.ts'
import { passages, passagePolicy } from '../../server/src/passages.ts'
import { sectionSearch } from '../../server/src/retrieval.ts'
import { RRF_C } from './lib.mjs'
import { EMBED_MODEL, RERANK_MODEL, embedText, loadEmbedder, loadReranker } from './models.mjs'
import { openIndex, rankDiscovery } from './discovery-search.mjs'

const spec = JSON.parse(await readFile(new URL('../lib/discovery-holdout.json', import.meta.url)))
const dir = 'build/api/server/data'
const snapshot = await new KnowledgeStore(await loadKnowledgeIndex(dir + '/knowledge.json', true), dir).snapshot()
assert.equal(snapshot.version, spec.version, 'Reproduce with the frozen snapshot')
assert.deepEqual(passagePolicy, spec.passages)
assert.equal(RRF_C, spec.rrf)
const manifest = { version: snapshot.version, passagePolicy, model: EMBED_MODEL, dtype: 'q8', pooling: 'cls', normalize: true, dimensions: 512 }
const byId = new Map()
for (const article of snapshot.articles) for (const section of article.sections) for (const text of passages(section.text)) {
  const { path, anchor, chunkId: id } = versionedSource(snapshot, articleSource(article, section, text))
  byId.set(id, { path, anchor, text, id })
}
const chunks = [...byId.values()]
const proof = {
  chain: ['/posts/js_core/', 'heading-16', '这个回调就返回 undefined'],
  cat: ['/posts/ai/how-ai-learns/', 'heading-6', '屁股底下，全是红垫'],
  binary: ['/posts/algorithm/binary_search/', 'heading-3', '遇到 100 还要往左找'],
  attention: ['/posts/ai/how-attention-works/', 'heading-2', '只许看自己和左边'],
  close: ['/posts/ai/llm-sse-streaming-chat/', 'heading-5', '只保证本侧响应写完'],
  restore: ['/posts/ai/llm-sse-to-ai-sdk/', 'sdk-restore', '重做失败或中途停止时'],
  settled: ['/posts/js_core/', 'heading-11', '它会等三项全都结束'],
  tdz: ['/posts/js_core/', 'heading-17', '执行到声明之前还不能读'],
}
const cases = spec.cases.filter(({ target }) => target in proof || target === 'none')
assert.equal(cases.length, 16)
function matches(chunk, target) {
  const [path, anchor, quote] = proof[target]
  return chunk.path === path && chunk.anchor === anchor && chunk.text.includes(quote)
}
for (const target in proof) assert.ok(chunks.some(c => matches(c, target)), 'Missing evidence for ' + target)

assert.ok(process.argv[2], 'Pass the local models directory (containing Xenova/)')
env.localModelPath = resolve(process.argv[2]) + '/'
env.allowLocalModels = true
env.allowRemoteModels = false
env.useFSCache = false
const start = performance.now()
const extractor = await loadEmbedder()
const rerank = await loadReranker()
const ready = performance.now()
const rows = []
for (let i = 0; i < chunks.length; i += 8) {
  const batch = chunks.slice(i, i + 8)
  const result = await extractor(batch.map(c => c.text), { pooling: manifest.pooling, normalize: manifest.normalize })
  const vectors = result.tolist()
  rows.push(...batch.map(({ id }, j) => ({ id, vector: vectors[j] })))
}
const data = JSON.stringify({ manifest, rows })
const readIndex = () => openIndex(JSON.parse(data), manifest, chunks)
const index = readIndex()
assert.ok(index)
console.error({ chunks: rows.length, indexBytes: Buffer.byteLength(data), modelLoadMs: ready - start, buildMs: performance.now() - ready })

// Prime the shared WeakMap once. Cold runs below use isolated snapshot objects.
sectionSearch(snapshot, '')
const measurements = []
const encode = query => embedText(extractor, query)
for (const cold of [true, false]) for (const { question: query, target, group } of cases) {
  for (const mode of ['bm25', 'vector', 'rrf', 'rerank']) {
    const before = performance.now()
    const lexical = mode === 'vector' ? [] : sectionSearch(cold ? { ...snapshot } : snapshot, query, undefined, undefined, 'passage', spec.pool)
      .map(source => ({ chunk: byId.get(versionedSource(snapshot, source).chunkId) }))
    const result = await rankDiscovery({ query, lexical, mode, pool: spec.pool, encode, rerank,
      index: mode === 'bm25' ? undefined : cold ? readIndex() : index, timeoutMs: 30000 })
    const ms = performance.now() - before
    assert.ok(!result.fallback, 'Model failure would invalidate comparison: ' + result.fallback)
    const ids = result.rows.map(({ chunk }) => chunk.id)
    const rank = target === 'none' ? null : ids.findIndex(id => matches(byId.get(id), target)) + 1
    measurements.push({ query, group, target, mode, cold, rank, ms, ids })
  }
}
for (const mode of ['bm25', 'vector', 'rrf', 'rerank']) {
  const trials = measurements.filter(m => m.mode === mode)
  const warm = trials.filter(m => !m.cold)
  const positive = warm.filter(m => m.rank !== null)
  for (const row of warm) assert.deepEqual(row.ids, trials.find(m => m.cold && m.query === row.query).ids)
  const percentiles = cold => {
    const times = trials.filter(m => m.cold === cold).map(m => m.ms).sort((a, b) => a - b)
    return [.5, .95].map(p => +times[Math.ceil(p * times.length) - 1].toFixed(1))
  }
  console.error({ mode, hit: positive.filter(m => m.rank && m.rank <= spec.k).length,
    mrr: positive.reduce((sum, m) => sum + (m.rank && m.rank <= spec.k ? 1 / m.rank : 0), 0) / positive.length,
    proof: positive.filter(m => m.rank && m.rank <= spec.input).length,
    wrong: warm.filter(m => m.rank === null && m.ids.length).length, cold: percentiles(true), warm: percentiles(false) })
}
if (process.argv.includes('--examples')) {
  // Freeze only public questions and ordered passage IDs. No weights, timings or inferred scores.
  const records = {}
  const locations = new Map()
  for (const target of ['binary', 'attention', 'cat', 'restore']) {
    const trials = measurements.filter(t => t.target === target && t.group === '口语' && !t.cold)
    assert.equal(trials.length, 4)
    const gold = chunks.find(c => matches(c, target))
    const ranks = Object.fromEntries(trials.map(({ mode, ids, rank }) => {
      assert.equal(ids.indexOf(gold.id) + 1, rank)
      return [mode, ids]
    }))
    for (const id of [gold.id, ...trials.flatMap(t => t.ids)]) {
      const { path, anchor, text } = byId.get(id)
      const article = snapshot.articles.find(a => a.path === path)
      const heading = article.sections.find(s => s.anchor === anchor).heading
      const start = Math.max(0, text.indexOf(proof[target][2]) - 18)
      const excerpt = (start ? '…' : '') + text.slice(start, start + 72) + (start + 72 < text.length ? '…' : '')
      locations.set(id, { path, anchor, heading: heading || article.title, excerpt })
    }
    records[target] = { question: trials[0].query, proof: gold.id, quote: proof[target][2], ...ranks }
  }
  console.log(JSON.stringify({ manifest, reranker: RERANK_MODEL, pool: spec.pool, input: spec.input, rrf: RRF_C,
    records, locations: Object.fromEntries(locations) }, null, 2))
} else console.log(JSON.stringify({ manifest, reranker: RERANK_MODEL, measurements }))
