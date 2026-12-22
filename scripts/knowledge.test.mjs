import test from 'node:test'
import assert from 'node:assert/strict'
import { auditKnowledge, auditKnowledgeIndex, extractSections, knowledgeVersion, packShards } from './lib/knowledge.mjs'

test('knowledge keeps real heading anchors and excludes UI, script and diagrams', () => {
  const sections = extractSections('<main><aside class="article-assistant"><p>AI速读</p></aside><h1 id="heading-0">正文</h1><p>保管柜保存状态</p><h2 id="explicit">例子</h2><div class="code-block"><button>复制</button><pre>  const x = 1</pre></div><div class="mermaid">graph TD</div><script>secret()</script></main>', '正文')
  assert.deepEqual(sections, [{ heading: '正文', anchor: 'heading-0', text: '保管柜保存状态' }, { heading: '例子', anchor: 'explicit', text: 'const x = 1' }])
  assert.notEqual(knowledgeVersion(sections), knowledgeVersion([...sections, { heading: '更新' }]))
})
test('reading layout preserves the original heading and searchable quotation', () => {
  const html = '<main><h1><span class="title-part">用 AI，</span><span class="title-part">怎么<span class="reading-word">判断</span>？</span></h1><p data-justify>先看<span class="reading-tail">读者怎么说。</span></p></main>'
  assert.deepEqual(extractSections(html, '文章'), [{ heading: '用 AI，怎么判断？', anchor: '', text: '先看读者怎么说。' }])
})
test('emphasizing a phrase preserves the original quotation', () => {
  const html = '<main><p data-reading-point><strong>我又怎么知道<em>自己有没有学会</em>？</strong></p></main>'
  assert.equal(extractSections(html, '文章')[0].text, '我又怎么知道自己有没有学会？')
})
test('only a declared inline entry splits a chapter and keeps its own excerpt', () => {
  const html = '<main><h2 id="intro">状态</h2><p>读取</p><span id="unused"></span><p>计算</p><span id="edit"></span><p>拼接文字</p></main>'
  assert.deepEqual(extractSections(html, 'React', 'edit'), [
    { heading: '状态', anchor: 'intro', text: '读取\n计算' },
    { heading: '状态', anchor: 'edit', text: '拼接文字' },
  ])
})

test('knowledge export fails for missing static body', () => {
  assert.throws(() => extractSections('<div>missing</div>', '正文'), /Missing article main/)
})
test('knowledge retains worked answers while excluding embedded lesson controls', () => {
  const sections = extractSections('<main><h2 id="exercise">题目</h2><p>预测顺序</p><div data-knowledge-exclude><p>你的预测</p><ol><li>等待运行</li></ol></div><details><summary>查看解析</summary><p>先执行同步代码</p></details></main>', '文章')
  assert.deepEqual(sections, [{ heading: '题目', anchor: 'exercise', text: '预测顺序\n先执行同步代码' }])
})
test('content versions do not change when schema parsing reorders object keys', () => {
  assert.equal(knowledgeVersion([{ title: 'A', sections: [{ heading: 'H', anchor: 'h', text: '正文' }] }]), knowledgeVersion([{ sections: [{ text: '正文', anchor: 'h', heading: 'H' }], title: 'A' }]))
})
test('knowledge rejects stale versions, missing anchors, missing articles and unpublished routes', () => {
  const catalog = [{ articles: [{ path: '/posts/test/a', title: 'A', description: '摘要', status: 'published' }] }]
  const article = { path: '/posts/test/a/', title: 'A', description: '摘要', sections: [{ heading: 'A', anchor: 'missing', text: '正文' }] }
  assert.match(auditKnowledge({ version: 'stale', articles: [article] }, catalog, () => '<main id="real">正文</main>').join('\n'), /missing anchor/)
  assert.match(auditKnowledge({ version: 'stale', articles: [] }, catalog, () => '').join('\n'), /omits published article/)
  assert.match(auditKnowledge({ version: 'stale', articles: [{ ...article, path: '/posts/unpublished/' }] }, catalog, () => '').join('\n'), /unpublished or unknown/)
  assert.match(auditKnowledge({ version: 'stale', articles: [] }, [], () => '').join('\n'), /content version is stale/)
})
test('knowledge audit rejects stale directory terms and missing search destinations even with a current hash', () => {
  const page = { path: '/posts/test/a', title: 'A', description: '摘要', status: 'published', searchTerms: ['首段延迟'], startAt: 'timing' }
  const articles = [{ ...page, path: page.path + '/', catalog: { fields: ['测试'], work: false },
    sections: [{ heading: 'A', anchor: 'intro', text: '正文' }] }]
  const errors = auditKnowledge({ version: knowledgeVersion(articles), articles }, [{ label: '测试', articles: [page] }],
    () => '<main><h1 id="intro">A</h1><p>正文</p></main>')
  assert.match(errors.join('\n'), /metadata differs/)
  assert.match(errors.join('\n'), /Unindexed search destination.*#timing/)
})

test('shard packing splits oversized categories, keeps small ones whole and preserves catalog order', () => {
  const article = (path, size) => ({ path, size })
  const measure = batch => batch.reduce((total, item) => total + item.size, 0)
  const small = [article('/posts/a/one/', 10), article('/posts/a/two/', 10)]
  assert.deepEqual(packShards(small, measure, 50), [small])
  const large = [article('/posts/a/one/', 30), article('/posts/a/two/', 30), article('/posts/a/three/', 30), article('/posts/a/four/', 10)]
  assert.deepEqual(packShards(large, measure, 50), [[large[0]], [large[1]], [large[2], large[3]]])
  // A single article larger than the limit still gets its own shard instead of an empty one.
  const oversized = article('/posts/a/huge/', 80)
  assert.deepEqual(packShards([oversized, article('/posts/a/next/', 10)], measure, 50), [[oversized], [{ path: '/posts/a/next/', size: 10 }]])
  assert.deepEqual(packShards([], measure, 50), [])
})
test('manifest audit catches stale articleCount, missing shard files and paths that no shard contains', () => {
  const articles = [{ path: '/posts/a/one/', category: 'A' }, { path: '/posts/a/two/', category: 'A' }]
  const entry = { file: 'knowledge/a.json', category: 'A', articleCount: 2, paths: articles.map(item => item.path) }
  const shard = { category: 'A', articles }
  assert.deepEqual(auditKnowledgeIndex({ version: 'v1', shards: [entry] }, new Map([[entry.file, shard]])), [])
  assert.match(auditKnowledgeIndex({ version: 'v1', shards: [{ ...entry, articleCount: 3 }] }, new Map([[entry.file, shard]])).join('\n'), /articleCount is stale/)
  assert.match(auditKnowledgeIndex({ version: 'v1', shards: [entry] }, new Map()).join('\n'), /missing shard file/)
  // A manifest path that the shard body does not contain must fail, not silently pass.
  assert.match(auditKnowledgeIndex({ version: 'v1', shards: [{ ...entry, paths: [...entry.paths, '/posts/a/ghost/'] }] }, new Map([[entry.file, shard]])).join('\n'), /paths differ/)
  assert.match(auditKnowledgeIndex({ version: 'v1', shards: [entry, { ...entry, file: 'knowledge/a-2.json' }] }, new Map([[entry.file, shard], ['knowledge/a-2.json', shard]])).join('\n'), /duplicate route/)
})
