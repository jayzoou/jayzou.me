import assert from 'node:assert/strict'
import { RRF_C, rrfFuse } from '../rag-lab/lib.mjs'
import spec from './discovery-holdout.json' with { type: 'json' }

// This archive stays usable after a new release. Never silently pair old rankings with new text.
export function checkExamples(archive) {
  const { manifest, records, locations, input, pool, rrf } = archive
  assert.equal(manifest.version, spec.version)
  assert.deepEqual(manifest.passagePolicy, spec.passages)
  assert.equal(input, spec.input)
  assert.equal(pool, spec.pool)
  assert.equal(rrf, RRF_C)
  for (const [target, task] of Object.entries(records)) {
    assert.ok(spec.cases.some(c => c.target === target && c.question === task.question))
    assert.ok(locations[task.proof].excerpt.includes(task.quote))
    const lists = [task.bm25, task.vector].map(ids => ids.map(id => ({ chunk: { id } })))
    assert.deepEqual(task.rrf, rrfFuse(lists, pool).map(row => row.chunk.id))
    assert.deepEqual([...task.rerank].sort(), [...task.rrf].sort())
    for (const ids of [task.bm25, task.vector, task.rrf, task.rerank]) {
      assert.ok(ids.length <= pool && new Set(ids).size === ids.length)
      for (const id of ids) {
        assert.match(id, /^[a-f0-9]{24}$/)
        assert.ok(locations[id])
      }
    }
  }
}
