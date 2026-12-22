import test from 'node:test'
import assert from 'node:assert/strict'
import { articleChanges } from './recent-articles.ts'

test('home activity dates published MDX once, skipping category indexes, deletions and unknown pages', () => {
  const changes = articleChanges([
    '1778000000', '', 'M\tpages/posts/ai/codex-independent-judgment.mdx', 'A\tpages/posts/algorithm/Index.mdx',
    'A\tpages/posts/not-published.mdx', 'D\tpages/posts/algorithm/array.mdx',
    '1777000000', '', 'A\tpages/posts/ai/codex-independent-judgment.mdx', 'A\tpages/posts/frontend/cache.mdx', 'A\tpages/posts/js_core/Index.mdx', 'A\tpages/posts/algorithm/hash.mdx',
  ].join('\n'))
  assert.deepEqual(changes, [
    { path: '/posts/ai/codex-independent-judgment', at: 1778000000000, added: false },
    { path: '/posts/frontend/cache', at: 1777000000000, added: true },
  ])
  assert.deepEqual(articleChanges(''), [])
})
