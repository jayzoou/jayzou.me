import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { performance } from 'node:perf_hooks'
import { loadCorpus, structChunks, chunkDoc, bm25Index, cosineRank, rrfFuse, scoreRetrieval, resolveSpans, SNAPSHOT } from './lib.mjs'
import { loadEmbedder, loadReranker, EMBED_MODEL, RERANK_MODEL } from './models.mjs'
import { searchArticles } from '../../build/api/server/src/knowledge.js'

const CACHE = 'node_modules/.cache/rag-lab'
const SIZES = [256, 512, 1024]

const percentile = (values, p) => {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  return Math.round(sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))])
}

async function vectorsFor(extractor, config, chunks) {
  const file = `${CACHE}/vectors-${config}.json`
  let cache = {}
  try { cache = JSON.parse(await readFile(file, 'utf8')) } catch { cache = {} }
  const missing = chunks.filter(chunk => !cache[chunk.id])
  const started = performance.now()
  for (let i = 0; i < missing.length; i += 32) {
    const batch = missing.slice(i, i + 32)
    const output = await extractor(batch.map(chunk => chunk.text), { pooling: 'cls', normalize: true })
    batch.forEach((chunk, index) => {
      cache[chunk.id] = Array.from(output.data.slice(index * 512, (index + 1) * 512))
    })
  }
  if (missing.length) await writeFile(file, JSON.stringify(cache))
  return { vectors: chunks.map(chunk => cache[chunk.id]), embedMs: Math.round(performance.now() - started), embedded: missing.length }
}

const corpus = await loadCorpus()
const suite = resolveSpans(corpus, JSON.parse(await readFile(new URL('./suite.json', import.meta.url), 'utf8')))
const knowledge = JSON.parse(await readFile(SNAPSHOT, 'utf8'))
const extractor = await loadEmbedder()
const rerank = await loadReranker()
const tokenizer = extractor.tokenizer

const chunksByConfig = { struct: structChunks(corpus) }
for (const size of SIZES) chunksByConfig[`c${size}`] = corpus.docs.flatMap(doc => chunkDoc(doc, size, tokenizer))
for (const chunks of Object.values(chunksByConfig)) {
  for (const chunk of chunks) if (!chunk.tokens) chunk.tokens = tokenizer.encode(chunk.text).length
}

const vectorsByConfig = {}
const chunkStats = {}
for (const [config, chunks] of Object.entries(chunksByConfig)) {
  const { vectors, embedMs, embedded } = await vectorsFor(extractor, config, chunks)
  vectorsByConfig[config] = vectors
  const tokens = chunks.map(c => c.tokens).sort((a, b) => a - b)
  chunkStats[config] = { chunks: chunks.length, tokensP50: percentile(tokens, 0.5), tokensMax: tokens.at(-1), embedMs, embedded }
  console.log('embedded', config, chunkStats[config])
}

const lexical = bm25Index(chunksByConfig.c512)
const structByAnchor = new Map()
for (const chunk of chunksByConfig.struct) structByAnchor.set(chunk.docId + '#' + chunk.heading, chunk)

function siteRuleRanked(query) {
  return searchArticles(knowledge, query).map(source => {
    const doc = corpus.byId.get(source.path)
    const section = doc.sections.find(s => s.anchor === source.anchor) || doc.sections[0]
    return structByAnchor.get(doc.id + '#' + section.heading)
  }).filter(Boolean)
}

const configs = ['struct-vector', 'c256-vector', 'c512-vector', 'c1024-vector', 'c512-hybrid', 'c512-hybrid-rerank', 'site-rule']
const results = {}
const timings = {}
const traces = {}
for (const config of configs) { results[config] = []; timings[config] = []; traces[config] = {} }
const rerankMs = []
const outside = []

for (const question of suite) {
  const queryVector = Array.from((await extractor(question.query, { pooling: 'cls', normalize: true })).data)
  const vectorTop = {}
  for (const config of ['struct', 'c256', 'c512', 'c1024']) {
    vectorTop[config] = cosineRank(queryVector, chunksByConfig[config], vectorsByConfig[config], 10)
  }
  const lexicalTop = lexical(question.query).slice(0, 10)
  const hybridPool = rrfFuse([
    Object.assign(vectorTop.c512.slice(0, 10), { name: 'vector' }),
    Object.assign(lexicalTop, { name: 'lexical' }),
  ], 20)

  const rankedByConfig = {}
  for (const config of configs) {
    const started = performance.now()
    let ranked
    if (config === 'site-rule') ranked = siteRuleRanked(question.query)
    else if (config.endsWith('-vector')) ranked = vectorTop[config.replace('-vector', '')].slice(0, 5)
    else if (config === 'c512-hybrid') ranked = hybridPool.slice(0, 5)
    else {
      const pairs = hybridPool.slice(0, 20)
      const rerankStarted = performance.now()
      const scored = []
      for (const row of pairs) scored.push({ ...row, rerankScore: await rerank(question.query, row.chunk.text) })
      rerankMs.push(Math.round(performance.now() - rerankStarted))
      ranked = scored.sort((a, b) => b.rerankScore - a.rerankScore || a.bestRank - b.bestRank).slice(0, 5)
    }
    timings[config].push(Math.round(performance.now() - started))
    rankedByConfig[config] = ranked
    const chunks = ranked.map(row => row.chunk || row)
    const score = scoreRetrieval(question, chunks)
    results[config].push({ id: question.id, answerable: question.answerable, ...score })
    traces[config][question.id] = ranked.map(row => {
      const chunk = row.chunk || row
      return { id: chunk.id, docId: chunk.docId, heading: chunk.heading, start: chunk.start, end: chunk.end, tokens: chunk.tokens, score: row.score ?? row.rrfScore ?? row.rerankScore ?? null, rerankScore: row.rerankScore ?? null, origins: row.origins ?? null }
    })
  }
  if (!question.answerable) {
    outside.push({ id: question.id, query: question.query, vectorTop1: Number(vectorTop.c512[0]?.score.toFixed(4)), hybridTop1: Number(hybridPool[0]?.rrfScore.toFixed(4)) })
  }
  console.log('done', question.id, configs.map(c => `${c}:${results[c].at(-1).firstRank ?? '-'}`).join(' '))
}

const answerable = suite.filter(q => q.answerable)
const summary = {}
for (const config of configs) {
  const rows = results[config].filter(r => r.answerable)
  summary[config] = {
    hitCount: rows.reduce((t, r) => t + r.hit, 0),
    hitAt5: Number((rows.reduce((t, r) => t + r.hit, 0) / answerable.length).toFixed(4)),
    mrrAt5: Number((rows.reduce((t, r) => t + r.rr, 0) / answerable.length).toFixed(4)),
    retrievalP50: percentile(timings[config], 0.5),
    retrievalP95: percentile(timings[config], 0.95),
  }
}

await mkdir('scripts/rag-lab/results', { recursive: true })
const run = {
  ranAt: new Date().toISOString(),
  corpusVersion: corpus.version,
  models: { embedding: EMBED_MODEL, rerank: RERANK_MODEL, pooling: 'cls', dtype: 'q8' },
  overlap: 64, rrfC: 60,
  chunkStats, summary, outside,
  rerank: { p50: percentile(rerankMs, 0.5), p95: percentile(rerankMs, 0.95), calls: rerankMs.length },
  perQuestion: results,
}
await writeFile('scripts/rag-lab/results/run.json', JSON.stringify(run, null, 2))
await writeFile('scripts/rag-lab/results/traces.json', JSON.stringify(traces, null, 2))

const line = config => `| ${config} | ${chunkStats[config.replace('-vector', '').replace('c512-hybrid-rerank', 'c512').replace('c512-hybrid', 'c512').replace('site-rule', 'struct')]?.chunks ?? '-'} | ${summary[config].hitCount}/16 | ${summary[config].hitAt5} | ${summary[config].mrrAt5} | ${summary[config].retrievalP50}/${summary[config].retrievalP95} |`
const tables = [
  '# RAG lab 结果（本地 ONNX，单次运行）',
  '',
  `语料版本 ${corpus.version}；embedding ${EMBED_MODEL}（cls, q8）；rerank ${RERANK_MODEL}；overlap 64；RRF c=60。`,
  '',
  '## 表 A：chunk 配置（检索固定为纯向量）',
  '',
  '| 配置 | 块数 | Hit@5 命中 | Hit@5 | MRR@5 | 检索 p50/p95 ms |',
  '| --- | ---: | ---: | ---: | ---: | ---: |',
  ...['struct-vector', 'c256-vector', 'c512-vector', 'c1024-vector'].map(line),
  '',
  '## 表 B：检索策略（chunk 固定 512）',
  '',
  '| 配置 | 块数 | Hit@5 命中 | Hit@5 | MRR@5 | 检索 p50/p95 ms |',
  '| --- | ---: | ---: | ---: | ---: | ---: |',
  ...['c512-vector', 'c512-hybrid', 'c512-hybrid-rerank'].map(line),
  '',
  `站内规则 baseline：Hit@5 ${summary['site-rule'].hitCount}/16，MRR@5 ${summary['site-rule'].mrrAt5}。`,
  `重排调用 p50/p95：${run.rerank.p50}/${run.rerank.p95} ms（${run.rerank.calls} 次，含 20 对/次）。`,
  '',
  '## 语料外题 top1 分数（分离度观察，非拒答判定）',
  '',
  ...outside.map(o => `- ${o.id} ${o.query}：vector ${o.vectorTop1}，hybrid ${o.hybridTop1}`),
].join('\n')
await writeFile('scripts/rag-lab/results/tables.md', tables + '\n')
console.log(tables)