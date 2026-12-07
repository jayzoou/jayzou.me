import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'

export const SNAPSHOT = 'scripts/rag-lab/corpus.json'
export const OVERLAP = 64
export const RRF_C = 60

export async function loadCorpus() {
  const knowledge = JSON.parse(await readFile(SNAPSHOT, 'utf8'))
  const docs = knowledge.articles.map(article => {
    let offset = 0
    const sections = article.sections.map(section => {
      const start = offset
      offset += section.text.length + 2
      return { ...section, start, end: start + section.text.length }
    })
    return { id: article.path, title: article.title, category: article.category, text: sections.map(s => s.text).join('\n\n'), sections }
  })
  return { version: knowledge.version, docs, byId: new Map(docs.map(d => [d.id, d])) }
}

export function headingAt(doc, start) {
  const section = doc.sections.find(s => start >= s.start && start < s.end + 2)
  return section?.heading || doc.title
}

const sentenceSegmenter = new Intl.Segmenter('zh', { granularity: 'sentence' })

export function chunkDoc(doc, size, tokenizer) {
  const count = (start, end) => tokenizer.encode(doc.text.slice(start, end)).length
  const pieces = []
  let cursor = 0
  for (const paragraph of doc.text.split(/\n\n/)) {
    const start = cursor
    cursor += paragraph.length + 2
    if (!paragraph.trim()) continue
    if (count(start, start + paragraph.length) <= size) pieces.push([start, start + paragraph.length])
    else pieces.push(...sentencePieces(doc.text, start, paragraph, size, count))
  }
  const ranges = []
  let current = null
  for (const [pieceStart, pieceEnd] of pieces) {
    if (!current) { current = [pieceStart, pieceEnd]; continue }
    if (count(current[0], pieceEnd) <= size) current[1] = pieceEnd
    else { ranges.push(current); current = [pieceStart, pieceEnd] }
  }
  if (current) ranges.push(current)
  return ranges.map(([start, end], index) => {
    let overlapTokens = 0
    if (index > 0) {
      const [previousStart, previousEnd] = ranges[index - 1]
      const sentences = sentenceOffsets(doc.text.slice(previousStart, previousEnd), previousStart)
      let tailStart = previousEnd
      for (let i = sentences.length - 1; i >= 0; i--) {
        if (count(sentences[i][0], previousEnd) > OVERLAP) break
        tailStart = sentences[i][0]
      }
      if (tailStart < start) { overlapTokens = count(tailStart, previousEnd); start = tailStart }
    }
    return makeChunk(doc, start, end, doc.text.slice(start, end), count(start, end), size, overlapTokens)
  })
}

function sentenceOffsets(text, base) {
  const out = []
  let offset = 0
  for (const { segment } of sentenceSegmenter.segment(text)) {
    if (segment.trim()) out.push([base + offset, base + offset + segment.length])
    offset += segment.length
  }
  return out
}

function sentencePieces(text, base, paragraph, size, count) {
  const out = []
  for (const [start, end] of sentenceOffsets(paragraph, base)) {
    if (count(start, end) <= size) { out.push([start, end]); continue }
    let head = start
    while (head < end) {
      let tail = Math.min(end, head + size)
      while (tail > head + 1 && count(head, tail) > size) tail = Math.ceil((head + tail) / 2)
      out.push([head, tail])
      head = tail
    }
  }
  return out
}

function makeChunk(doc, start, end, text, tokens, config, overlapTokens = 0) {
  return {
    id: createHash('sha256').update([doc.id, start, end, text].join('|')).digest('hex').slice(0, 16),
    docId: doc.id, start, end, text, tokens, config, overlapTokens,
    heading: headingAt(doc, start),
  }
}

export function structChunks(corpus) {
  return corpus.docs.flatMap(doc => doc.sections.map(section =>
    makeChunk(doc, section.start, section.end, section.text, 0, 'struct')))
}

const wordSegmenter = new Intl.Segmenter('zh-CN', { granularity: 'word' })
const STOPWORDS = new Set(['的', '了', '是', '吗', '什么', '怎么', '如何', '请问', '一下', '为什么', '哪些', '有没有'])

export function lexicalTokens(text) {
  const parts = String(text).normalize('NFKC').match(/[A-Za-z0-9_]+|[^A-Za-z0-9_]+/gu) ?? []
  return parts.flatMap(part => {
    if (/^[A-Za-z0-9_]+$/.test(part)) return [part.toLowerCase()]
    return [...wordSegmenter.segment(part)].filter(s => s.isWordLike).map(s => s.segment)
  }).filter(token => !STOPWORDS.has(token))
}

export function bm25Index(chunks) {
  const docs = chunks.map(chunk => lexicalTokens(chunk.text))
  const df = new Map()
  for (const tokens of docs) for (const term of new Set(tokens)) df.set(term, (df.get(term) || 0) + 1)
  const avgdl = docs.reduce((t, d) => t + d.length, 0) / docs.length
  const k1 = 1.2, b = 0.75
  return query => {
    const terms = lexicalTokens(query)
    return chunks.map((chunk, i) => {
      const tokens = docs[i]
      const tf = new Map()
      for (const term of tokens) tf.set(term, (tf.get(term) || 0) + 1)
      let score = 0
      for (const term of terms) {
        const f = tf.get(term) || 0
        if (!f) continue
        const idf = Math.log(1 + (docs.length - (df.get(term) || 0) + 0.5) / ((df.get(term) || 0) + 0.5))
        score += idf * (f * (k1 + 1)) / (f + k1 * (1 - b + b * tokens.length / avgdl))
      }
      return { chunk, score }
    }).filter(r => r.score > 0).sort((a, b) => b.score - a.score)
  }
}

export function cosineRank(queryVector, chunks, vectors, limit) {
  return chunks.map((chunk, i) => {
    const vector = vectors[i]
    let score = 0
    for (let d = 0; d < vector.length; d++) score += queryVector[d] * vector[d]
    return { chunk, score }
  }).sort((a, b) => b.score - a.score).slice(0, limit)
}

export function rrfFuse(lists, limit) {
  const merged = new Map()
  for (const list of lists) {
    list.forEach((row, rank) => {
      const entry = merged.get(row.chunk.id) || { chunk: row.chunk, rrfScore: 0, bestRank: Infinity, origins: [] }
      entry.rrfScore += 1 / (RRF_C + rank + 1)
      entry.bestRank = Math.min(entry.bestRank, rank + 1)
      entry.origins.push(list.name)
      merged.set(row.chunk.id, entry)
    })
  }
  return [...merged.values()].sort((a, b) => b.rrfScore - a.rrfScore || a.bestRank - b.bestRank).slice(0, limit)
}

export function covers(chunk, span) {
  return chunk.docId === span.docId && chunk.start <= span.start && chunk.end >= span.end
}

export function scoreRetrieval(question, ranked, k = 5) {
  if (!question.answerable) return null
  const index = ranked.slice(0, k).findIndex(chunk => question.spans.some(span => covers(chunk, span)))
  return { firstRank: index < 0 ? null : index + 1, hit: index < 0 ? 0 : 1, rr: index < 0 ? 0 : 1 / (index + 1) }
}

export function resolveSpans(corpus, suite) {
  return suite.map(question => ({
    ...question,
    spans: (question.gold || []).map(({ path, quote }) => {
      const doc = corpus.byId.get(path)
      const start = doc?.text.indexOf(quote)
      if (!doc || start < 0) throw new Error(`gold quote not found: ${question.id} ${path}`)
      return { docId: path, start, end: start + quote.length }
    }),
  }))
}