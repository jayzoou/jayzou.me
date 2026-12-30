import assert from 'node:assert/strict'
import test from 'node:test'
import archive from '../src/lib/ai/retrievalExamples.json' with { type: 'json' }
import { checkExamples } from './lib/check-retrieval-examples.mjs'

test('公开四路排名可回到冻结问题和预算，区分缺候选、截断、重排改善与退化', () => {
  checkExamples(archive)
  const results = Object.fromEntries(Object.entries(archive.records).map(([key, c]) =>
    [key, [c.bm25, c.vector, c.rrf, c.rerank].map(ids => ids.indexOf(c.proof) + 1)]))
  assert.deepEqual(results, { binary: [0, 3, 3, 2], attention: [0, 0, 0, 0], cat: [0, 1, 2, 4], restore: [0, 5, 5, 6] })
})

test('拒绝混用快照、修改预算、删候选、换目标原句或改写融合顺序', () => {
  for (const corrupt of [
    d => { d.manifest.version = 'outdated' }, d => { d.input++ },
    d => { d.records.binary.rerank.pop() }, d => { d.records.restore.quote = '编造原句' },
    d => { d.records.cat.rrf.reverse() }, d => { delete d.locations[d.records.cat.bm25[0]] },
  ]) {
    const copy = structuredClone(archive)
    corrupt(copy)
    assert.throws(() => checkExamples(copy))
  }
})
