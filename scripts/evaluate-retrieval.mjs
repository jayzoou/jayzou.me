import { retrieve } from '../server/src/retrieval.ts'
import { findArticles } from '../server/src/articleSearch.ts'
import { articleRows, workPages, searchRows } from '../src/lib/articleList.ts'
import { catalogSearchData, latestArticles } from '../src/content/catalog.ts'
import { sourceLimit } from '../shared/ai/ranking.ts'
import assert from 'node:assert/strict'
import { KnowledgeStore, loadKnowledgeIndex, searchArticles } from '../server/src/knowledge.ts'
import { questions, absent, variants } from './retrieval-cases.mjs'

const root = new URL('../build/api/server/data/', import.meta.url)
const store = new KnowledgeStore(await loadKnowledgeIndex(new URL('knowledge.json', root), true), root)
const knowledge = await store.snapshot()
const { retiredArticles, articleRedirects } = await import('./article-redirects.ts')
for (const route of [...retiredArticles, ...articleRedirects.keys()]) {
  assert.ok(!knowledge.articles.some(article => article.path === route + '/'), 'Obsolete source: ' + route)
}
console.log('Snapshot', knowledge.version)
function evaluate(name, search) {
  let sections = 0, excerpts = 0, first = 0
  const times = []
  for (const [question, slug, allowed] of questions) {
    const path = '/posts/' + slug + '/'
    const article = findArticle(path)
    for (const [n, quote] of Object.entries(allowed)) {
      assert.ok(article.sections.find(s => s.anchor === 'heading-' + n)?.text.includes(quote), 'Stale evidence: ' + path + n)
    }
    const start = performance.now()
    const results = search(knowledge, question)
    times.push(performance.now() - start)
    const hit = results.find(s => s.path === path && allowed[s.anchor.slice(8)])
    if (hit) {
      sections++
      if (results[0] === hit) first++
      if (hit.excerpt.includes(allowed[hit.anchor.slice(8)])) excerpts++
    }
    if (process.argv.includes('--details')) console.log(hit ? '+' : '-', question, results.map(s => s.path.split('/').at(-2) + '#' + s.anchor.slice(8)).join(' '))
  }
  const falseHits = absent.filter(q => search(knowledge, q).length)
  const cold = times.shift()
  times.sort((a, b) => a - b)
  const percentile = p => times[Math.ceil(times.length * p) - 1].toFixed(2)
  console.log(name, { first, sections, excerpts, falseHits, coldMs: cold.toFixed(2), p50Ms: percentile(.5), p95Ms: percentile(.95) })
  return { sections, excerpts, falseHits }
}
function findArticle(path) {
  const article = knowledge.articles.find(a => a.path === path)
  assert.ok(article, path)
  return article
}
evaluate('keywords', searchArticles)
const results = evaluate('sections', retrieve)
const minimum = questions.length - 4
assert.ok(results.sections >= minimum && results.excerpts >= minimum, `Need supporting passages for at least ${minimum}/${questions.length}`)
assert.deepEqual(results.falseHits, [])

// Check the actual evidence selected for the model, not just the top three candidates.
const { resolveReading, textOnly } = await import('../server/src/chatReference.ts')
// The public /inside/ demonstration quotes the first evidence actually chosen by the API.
const { questions: insideQuestions } = await import('../src/component/inside/evidence.ts')
for (const { text, section, quote } of insideQuestions) {
  const source = resolveReading(knowledge, text, {}).reading?.sources[0]
  assert.equal(source?.path, '/posts/js_core/', text)
  assert.equal(source.anchor, 'heading-' + section, text)
  assert.ok(source.excerpt.includes(quote), 'Stale /inside/ excerpt: ' + text)
}
const reworded = variants.map(([index, question]) => [question, ...questions[index].slice(1)])
for (const [query, slug, allowed] of [...questions, ...reworded]) {
  const source = resolveReading(knowledge, query, {}).reading?.sources[0]
  assert.equal(source?.path, '/posts/' + slug + '/', query)
  const quote = allowed[source.anchor.slice(8)]
  assert.ok(quote && source.excerpt.includes(quote), query)
}
console.log('Verified the chosen evidence for', questions.length, 'original questions and', reworded.length, 'paraphrases')
assert.equal(resolveReading(knowledge, '这两个点赞按钮为什么会一起变？', {}).reading?.sources[0]?.path, '/posts/js_core/')
const closure = { path: '/posts/js_core/', anchor: 'heading-9' }
const promise = { path: '/posts/js_core/', anchor: 'heading-16' }
const pair = [closure, promise]
const turns = [
  ['能举个更简单的例子吗？', { previousSources: [promise] }, [promise]],
  ['请再换种说法', { previousSources: [closure] }, [closure]],
  ['关掉文章后会怎样？', { previousSources: [closure] }, [{ ...closure, anchor: 'heading-12' }]],
  ['那被动语态怎么学？', { previousSources: [closure] }, [{ path: '/posts/english/grammar/', anchor: 'heading-6' }]],
  ['第二篇讲了什么？', { previousSources: pair }, [promise]],
  ['这两个对比', { previousSources: pair }, pair],
  ['这篇呢？', { previousSources: pair }, []],
  ['那关掉文章呢？', { previousSources: [closure] }, [{ ...closure, anchor: 'heading-12' }]],
  ['再用入门的方式解释', { reference: closure }, [closure]],
  ['这是什么意思？不要卡片', { reference: promise }, [promise]],
  ['第二篇呢', { previousSources: [closure], previousList: pair }, [promise]],
  ['改问 Promise，链里漏写 return 呢', { reference: closure }, [promise]],
  ['这篇呢', {}, []],
  ['继续说', { reference: { ...closure, version: 'outdated' } }, []],
]
for (const [question, context, expected] of turns) {
  const { reading, notice } = resolveReading(knowledge, question, context)
  if (!expected.length) assert.ok(notice, question)
  else assert.deepEqual(reading?.sources.map(({ path, anchor }) => ({ path, anchor })), expected, question)
}
assert.ok(textOnly('这是什么意思？不要卡片'))
console.log('Verified', turns.length, 'context scenarios')

const { studyPath, studyKeyFor } = await import('../shared/ai/chapters.ts')
const topicArticle = slug => findArticle(studyPath('/posts/' + slug) + '/')

// Validate the actual public snapshot, including both reading and practice targets.
const { tasks, bridges, terms } = await import('../shared/ai/study.ts')
for (const [slug, [read, practice]] of Object.entries(tasks)) {
  const article = topicArticle(slug)
  for (const number of [read, practice]) {
    assert.ok(article.sections.some(s => s.anchor === 'heading-' + number), 'Missing study step: ' + slug + '#' + number)
  }
}
for (const [, slug] of terms) topicArticle(slug)
for (const [a, b] of bridges) {
  assert.notEqual(a, b)
  topicArticle(a)
  topicArticle(b)
}
for (const [question, expected] of [
  ['闭包和作用域有什么联系？', ['js_core/closure', 'js_core/scope']],
  ['Promise 和事件循环的关系是什么？', ['js_core/promise', 'js_core/event_loop']],
  ['this 和原型有什么联系？', ['js_core/this', 'js_core/prototype']],
  ['RAG 和 Agent 有什么关联？', ['ai/rag-knowledge-base', 'ai/agent-loop-guardrails-mcp']],
]) {
  const result = resolveReading(knowledge, question, {})
  assert.deepEqual(result.reading?.sources.map(s => studyKeyFor(s.path, s.anchor)), expected.map(s => '/posts/' + s), question)
}
console.log('Verified', bridges.length, 'connections and', Object.keys(tasks).length, 'guided topics')

// Exercise the serialized snapshot, including order across shards, against the reader's directory.
const queries = new Set(['Ａｇｅｎｔ', '  KV  Cache ', 'AI 订单', '评分'])
for (const { article, category } of [...articleRows, ...workPages]) {
  for (const name of [article.title, article.part, ...(article.aliases ?? []), ...catalogSearchData(article, category).fields]) {
    if (name) queries.add(name)
  }
}
for (const query of queries) {
  const rows = [...searchRows(articleRows, query), ...searchRows(workPages, query)]
  const expected = rows.slice(0, sourceLimit).map(row => row.article.path + '/')
  assert.ok(expected.length, query)
  for (const enhanced of [true, false]) {
    const results = findArticles(knowledge, query, enhanced)
    assert.deepEqual(results.map(s => s.path), expected, query)
    for (const result of results) {
      const section = findArticle(result.path).sections.find(s => s.anchor === result.anchor)
      assert.ok(section && result.excerpt && section.text.includes(result.excerpt.replace(/^…|…$/g, '')), query + ' ' + result.path)
    }
  }
}
assert.deepEqual(findArticles(knowledge, '  ').map(s => s.path), latestArticles.slice(0, 5).map(row => row.article.path + '/'))
for (const [query, slug, anchor] of [
  ['前缀缓存', 'ai/context-first-text'], ['有哪些关于首段延迟的文章？', 'ai/context-first-text'],
  ['研究 Agent', 'ai/research-agent-or-tools'], ['评分', 'ai/llm-sse-to-ai-sdk', 'coach-score'],
  ['动手写 React', 'frontend/react-for-vue', 'reply-chunks'], ['事件循环', 'js_core', 'heading-7'],
]) {
  for (const enhanced of [true, false]) {
    const [hit] = findArticles(knowledge, query, enhanced)
    assert.equal(hit?.path, '/posts/' + slug + '/', query)
    if (anchor) assert.equal(hit.anchor, anchor, query)
  }
}
for (const query of absent) assert.deepEqual(findArticles(knowledge, query), [], query)
console.log('Verified directory order, API results and original excerpts for', queries.size, 'queries in both search modes')
