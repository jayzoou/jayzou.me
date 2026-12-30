import test from 'node:test'
import assert from 'node:assert/strict'
import { openIndex, rankDiscovery } from './rag-lab/discovery-search.mjs'

const manifest = { version: 'blog-1', passagePolicy: { revision: 1 }, model: 'fixture', dimensions: 2 }
const passages = ['a', 'b', 'c'].map(id => ({ id, text: id }))
const data = { manifest, rows: [{ id: 'a', vector: [0, 1] }, { id: 'b', vector: [0.8, 0.6] }, { id: 'c', vector: [1, 0] }] }
const lexical = passages.slice(0, 2).map(chunk => ({ chunk }))
const config = { query: 'test', mode: 'rrf', pool: 2, index: openIndex(data, manifest, passages), lexical,
  encode: async () => [1, 0], timeoutMs: 1000 }

test('同一段分列两路第二时，融合后排第一，重排只能调整融合池顺序', async () => {
  const ids = result => result.rows.map(r => r.chunk.id)
  assert.deepEqual(ids(await rankDiscovery({ ...config, mode: 'vector' })), ['c', 'b'])
  assert.deepEqual(ids(await rankDiscovery(config)), ['b', 'a'])
  const seen = []
  const result = await rankDiscovery({ ...config, mode: 'rerank', rerank: async (_, text) => seen.push(text) })
  assert.deepEqual(seen, ['b', 'a'])
  assert.deepEqual(ids(result), ['a', 'b'])
})

test('旧版本、错误切分、编码器或向量顺序不匹配时，未经编码就返回原检索结果', async () => {
  for (const changed of [{ version: 'old' }, { passagePolicy: { revision: 2 } }, { model: 'other' }, { dimensions: 3 }])
    assert.equal(openIndex(data, { ...manifest, ...changed }, passages), undefined)
  const index = openIndex(data, manifest, [...passages].reverse())
  let calls = 0
  const result = await rankDiscovery({ ...config, index, encode: () => ++calls })
  assert.equal(calls, 0)
  assert.deepEqual(result, { rows: lexical, fallback: 'index' })
})

test('编码异常、非法向量、重排失败或超时都保留原顺序，空结果保持为空', async () => {
  const fail = async () => { throw Error('unavailable') }
  const hang = () => new Promise(() => {})
  for (const overrides of [{ encode: fail }, { encode: () => [1] }, { encode: () => [1, NaN] },
    { mode: 'rerank', rerank: fail }, { encode: hang }, { mode: 'rerank', rerank: hang }]) {
    const result = await rankDiscovery({ ...config, ...overrides, timeoutMs: 20 })
    assert.equal(result.fallback, Object.values(overrides).includes(hang) ? 'timeout' : 'model')
    assert.deepEqual(result.rows, lexical)
  }
  assert.deepEqual((await rankDiscovery({ ...config, lexical: [], encode: fail })).rows, [])
})
