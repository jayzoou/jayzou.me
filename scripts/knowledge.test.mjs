import test from 'node:test'
import assert from 'node:assert/strict'
import { crossFacts, crossScores } from '../shared/ai/crossReferenceStudy.ts'
import { checkRagSections, ragSections } from './lib/rag-sections.mjs'
import { auditKnowledge, auditKnowledgeIndex, extractSections, knowledgeVersion, lookupMeasurements, verifyCrossStudy, packShards, readingBlocks, sectionErrors } from './lib/knowledge.mjs'

test('every RAG lesson destination belongs to the published revision and participates in the version', () => {
  const sections = ragSections()
  checkRagSections(sections)
  assert.throws(() => checkRagSections(sections.slice(1)), /Missing or stale/)
  for (const change of [{ view: 'answer' }, { revision: 'old' }, { step: 100 }, { node: 'missing' }]) {
    const stale = structuredClone(sections)
    Object.assign(stale[0].target, change)
    assert.notEqual(knowledgeVersion(stale), knowledgeVersion(sections))
    assert.throws(() => checkRagSections(stale), /Missing or stale/)
  }
})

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
test('a lab without quotable text or a usable anchor cannot become a reading target', () => {
  const path = '/posts/frontend/pool/'
  const html = '<main><h2 id="pool">并发</h2><section data-knowledge-exclude><p>运行 3</p></section></main>'
  assert.deepEqual(sectionErrors(path, extractSections(html, '并发'), html), ['Knowledge has no body sections: ' + path])
  const body = html.replace('</main>', '<p>有名额才启动任务。</p></main>')
  const sections = extractSections(body, '并发')
  assert.deepEqual(sectionErrors(path, sections, body), [])
  assert.equal(sections[0].text, '有名额才启动任务。')
  assert.deepEqual(sectionErrors(path, sections, '<main></main>'), ['Knowledge has missing anchor: ' + path + '#pool'])
  assert.deepEqual(sectionErrors(path, [...sections, ...sections], body), ['Knowledge has duplicate anchor: ' + path + '#pool'])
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

test('inline block export preserves split paragraphs and Shiki indentation, excludes controls and refuses duplicate IDs', () => {
  const html = '<main><h1 id="intro">引子</h1><blockquote><p data-aju="p1-1234567890">大促<span>期间</span></p></blockquote>'
    + '<div data-knowledge-exclude><p data-aju="p2-1234567890">假数据</p></div>'
    + '<h2 id="example">示例</h2><pre data-aju="c3-1234567890"><code><span>{</span>\n<span>  let </span><span>x = 0</span>\n}</code></pre></main>'
  const sections = extractSections(html, '示例')
  const blocks = readingBlocks(html, sections)
  assert.deepEqual(blocks, [
    { id: 'p1-1234567890', text: '大促期间', anchor: 'intro', quote: 1 },
    { id: 'c3-1234567890', text: '{\n  let x = 0\n}', anchor: 'example' },
  ])
  assert.throws(() => readingBlocks(html.replace('c3-', 'p1-'), sections), /Ambiguous/)
  assert.notEqual(knowledgeVersion([{ sections, blocks }]), knowledgeVersion([{ sections }]))
})

test('only the reviewed, excluded measurement table supplies request counts, never ranking text', () => {
  const rows = [['问法', '改前', '改后'], ['有哪些 RAG 相关文章？', '0 次', '0 次'],
    ['RAG 有哪些相关文章？', '1 次', '0 次'], ['RAG 是什么？', '1 次', '1 次']]
  const table = '<table>' + rows.map(row => '<tr>' + row.map(value => '<td>' + value + '</td>').join('') + '</tr>').join('') + '</table>'
  const html = '<main><h2 id="heading-2">实测</h2><p>核对原文。</p><div data-knowledge-exclude>' + table + '</div></main>'
  assert.deepEqual(lookupMeasurements(html, 'heading-2'), rows.slice(1))
  assert.equal(extractSections(html, '实测')[0].text, '核对原文。')
  for (const invalid of [html.replace('0 次', '3 次'), html.replace(table, ''), html.replace(table, table + table),
    html.replace('data-knowledge-exclude', ''), html.replace('heading-2', 'heading-3'), html.replace('RAG 是什么', '另外的问题')])
    assert.throws(() => lookupMeasurements(invalid, 'heading-2'), /语序实验/)
})

test('公开补查表和分项原文必须在同一项目内，隐藏、改写或换掉分母不能通过校验', () => {
  const table = '<table>' + crossScores.map(row => '<tr>' + row.map(value => '<td>' + value + '</td>').join('') + '</tr>').join('') + '</table>'
  const rows = Object.values(crossFacts).map(f => `<div id="${f.anchor}"><dt>${f.label}</dt><dd>${f.quote}</dd></div>`)
  const html = '<main><article id="project-jayzou"><section aria-label="阿橘补查实验" data-knowledge-exclude>' +
    table + '<dl>' + rows.join('') + '</dl></section></article></main>'
  verifyCrossStudy(html)
  for (const invalid of [html.replace('project-jayzou', 'project-other'), html.replace('data-knowledge-exclude', ''),
    html.replace('合计（10 题）', '合计（7 题）'), html.replace('>7</td>', '>9</td>'), html.replace('aju-cross-replay', 'old'),
    html.replace('7 次决策全部超时', '7 次决策均成功'), html.replace('默认关闭', '默认开启'),
    html.replace(rows[0], rows[0] + rows[0]), html.replace('<dl>', '<dl hidden>'), html.replace('<dl>', '<dl aria-hidden="true">')]) {
    assert.throws(() => verifyCrossStudy(invalid), /project evidence|cross-reference results/)
  }
})
