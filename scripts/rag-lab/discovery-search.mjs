import { isDeepStrictEqual } from 'node:util'
import { cosineRank, rrfFuse } from './lib.mjs'

function valid(vector, dimensions) {
  return Array.isArray(vector) && vector.length === dimensions && vector.every(Number.isFinite)
}

// Bind rows to the current published passages, never to URLs from the vector file.
export function openIndex(data, manifest, passages) {
  if (!isDeepStrictEqual(data?.manifest, manifest) || data.rows?.length !== passages.length) return
  if (!passages.every(({ id }, i) => data.rows[i]?.id === id && valid(data.rows[i].vector, manifest.dimensions))) return
  return { passages, dimensions: manifest.dimensions, vectors: data.rows.map(row => row.vector) }
}

// Offline only. A failed optional stage returns exactly the validated lexical candidates.
export async function rankDiscovery({ query, lexical, mode, index, pool, encode, rerank, timeoutMs }) {
  const baseline = { rows: lexical }
  if (mode === 'bm25') return baseline
  if (!index) return { ...baseline, fallback: 'index' }
  const controller = new AbortController()
  async function rank() {
    const vector = await encode(query, controller.signal)
    if (!valid(vector, index.dimensions)) throw Error('encoding')
    const dense = cosineRank(vector, index.passages, index.vectors, pool)
    if (mode === 'vector') return { rows: dense }
    const fused = rrfFuse([lexical, dense], pool)
    if (mode === 'rrf') return { rows: fused }
    const rows = []
    for (const { chunk } of fused) {
      controller.signal.throwIfAborted()
      const score = await rerank(query, chunk.text, controller.signal)
      if (!Number.isFinite(score)) throw Error('rerank')
      rows.push({ chunk, score })
    }
    return { rows: rows.sort((a, b) => b.score - a.score) }
  }
  let timer
  try {
    return await Promise.race([rank(), new Promise(resolve => {
      timer = setTimeout(() => {
        controller.abort()
        resolve({ ...baseline, fallback: 'timeout' })
      }, timeoutMs)
    })])
  } catch {
    return { ...baseline, fallback: 'model' }
  } finally {
    clearTimeout(timer)
  }
}
