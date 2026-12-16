import assert from 'node:assert/strict'
import test from 'node:test'
import { completeArticleReport } from './lib/article-report.mjs'

const record = { path: '/posts/example', bytes: 90, lines: 8, moduleBytes: 100, paragraphs: 1, blocks: 1,
  language: 'js', highlighted: 1, spans: 1, headings: 0, generated: 0, anchors: [], suppliedTitle: true }
const html = `<head><title>测试</title><meta name="description" content="摘要"><link rel="canonical" href="/posts/example/"></head>
<body><nav><h2 id="nav">跳过</h2></nav><main><h1>标题</h1><h2 id="a">组件标题</h2><h3>无锚点</h3>
<pre class="shiki github-dark"><code><span class="line"><span style="color:#abc123">  &lt;test&gt;</span></span></code></pre>
<script>private()</script></main></body>`

test('article report uses rendered main, preserves code indentation and excludes scripts outside samples', () => {
  const { page } = completeArticleReport('/posts/example/', record, html)
  assert.equal(page.bytes, Buffer.byteLength(html))
  assert.equal(page.sections, 1)
  assert.equal(page.heading, '<h1>标题</h1>')
  assert.equal(page.blocks, 1)
  assert.deepEqual(page.code, [[{ value: '  <test>', color: '#abc123' }]])
  assert.doesNotMatch(JSON.stringify(page), /private|跳过/)
})

test('reject incomplete builds, mismatched routes and missing static article content', () => {
  assert.throws(() => completeArticleReport('/posts/other', record, html), /mismatch/)
  assert.throws(() => completeArticleReport(record.path, { ...record, moduleBytes: 0 }, html), /mismatch/)
  assert.throws(() => completeArticleReport(record.path, record, '<body></body>'), /Missing article main/)
})
