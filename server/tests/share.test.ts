import test from 'node:test'
import assert from 'node:assert/strict'
import { readShare, shareUrl, type Shared, type Snapshot } from '../../src/lib/explore/share.js'
import { createExperiment } from '../../src/lib/explore/experiment.js'
import { features } from '../../shared/explore/features.js'

const homepage = new URL('https://example.test/?goal=secret#private-heading')
const cat: Shared<'feature'> = { kind: 'feature', feature: features[0].id, version: 1,
  values: { radius: 3.2, rotation: 14, shift: 0, direction: 'away', guides: false }, compare: true,
  spot: { x: -33.5, y: 74 }, steps: ['curve', 'guard'] }
const article: Shared<'article'> = { kind: 'article', path: '/posts/js_core', view: '实验',
  lab: '阅读目录', highlight: 'HTML', outline: '仅二级', live: false, anchor: 'heading-3' }

test('public snapshots round-trip and omit the surrounding query and fragment', () => {
  const inputs: Snapshot[] = [cat, article,
    { kind: 'guide', steps: ['eyes', 'guard'], start: 1 },
    { kind: 'stream', ending: '意外断流', display: '按句', count: 5 },
    { kind: 'agent', name: 'recommendArticles', mode: '执行失败', step: 2, cursor: 2 },
    { kind: 'rag', limit: 1, minimum: 4 }, { kind: 'rag', sample: 'restore' },
  ]
  for (const data of inputs) {
    const url = new URL(shareUrl(data, homepage))
    assert.equal(url.origin, homepage.origin)
    assert.equal(url.search, '')
    assert.doesNotMatch(url.hash, /secret|private-heading/)
    assert.deepEqual(readShare(url.hash, url.pathname), data)
  }
  const url = new URL(shareUrl(article, homepage))
  assert.equal(readShare(url.hash, '/'), undefined)
  const store = createExperiment(features[0], 'recipient', cat)
  assert.equal(store.snapshot().canUndo, false)
  assert.equal(store.snapshot().compare, true)
  store.run({ type: 'set', values: { rotation: 1 } })
  store.run({ type: 'undo' })
  assert.deepEqual(store.snapshot().values, cat.values)
})

test('malformed, incompatible or executable states cannot be imported', () => {
  for (const data of [
    { ...cat, version: 2 }, { ...cat, feature: 'unknown' }, { ...cat, spot: { x: -160, y: 0 } },
    { ...cat, spot: undefined }, { ...cat, values: { ...cat.values, rotation: 1.2 } },
    { ...cat, values: { ...cat.values, guides: 1 } }, { ...cat, values: { rotation: 1 } },
    { ...cat, action: { type: 'undo' } }, { ...cat, steps: ['eyes', 'eyes'] },
    { kind: 'guide', steps: ['guard'], start: 1 }, { kind: 'guide', steps: ['https://outside'], start: 0 },
    { kind: 'guide', steps: ['eyes'], start: 0, goal: 'personal' },
    { kind: 'stream', ending: '意外断流', display: '按句', count: 6 },
    { kind: 'agent', name: 'showResumeSection', mode: '成功', step: 3, cursor: 1 },
    { kind: 'rag', sample: 'cat', limit: 1 }, { kind: 'rag', sample: 'private-question' },
    { kind: 'rag', limit: 1, minimum: 4, ranking: { scanned: 4, matched: 1, groups: 1, required: 1,
      candidates: [{ path: article.path + '/', title: 12, heading: 4, description: 0, body: 2, score: 18, related: true, section: 2 }] } },
    { kind: 'rag', minimum: 100, limit: 1 }, { ...article, anchor: '#foo' },
  ]) {
    const hash = '#explore=1.' + Buffer.from(JSON.stringify(data)).toString('base64url')
    assert.equal(readShare(hash, article.path), undefined)
  }
  for (const hash of ['#heading-1', '#explore=2.x', '#explore=1.%', '#explore=1.' + 'A'.repeat(4096)]) {
    assert.equal(readShare(hash, '/'), undefined)
  }
})
