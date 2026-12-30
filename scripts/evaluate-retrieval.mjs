import { evaluateMcp } from './lib/evaluate-mcp.mjs'
import { crossScores } from '../shared/ai/crossReferenceStudy.ts'
import { evaluateComparisons, gate } from './lib/evaluate-comparisons.mjs'
import { evaluateDiscovery } from './lib/evaluate-discovery.mjs'
import { evaluateDecisions } from './lib/evaluate-decisions.mjs'
import archive from '../src/lib/ai/retrievalExamples.json' with { type: 'json' }
import { checkExamples } from './lib/check-retrieval-examples.mjs'
import { sectionSearch, retrieve } from '../server/src/retrieval.ts'
import { findArticles } from '../server/src/articleSearch.ts'
import { articleRows, workPages, searchRows } from '../src/lib/articleList.ts'
import { catalogSearchData, latestArticles } from '../src/content/catalog.ts'
import { sourceLimit } from '../shared/ai/ranking.ts'
import assert from 'node:assert/strict'
import { sourceReference } from '../shared/ai/contracts.ts'
import { KnowledgeStore, loadKnowledgeIndex, searchArticles, resolveSources, versionedSource } from '../server/src/knowledge.ts'
import { evaluateFollowups } from './lib/evaluate-followups.mjs'
import { questions, absent, variants, frontendCases } from './retrieval-cases.mjs'

const root = new URL('../build/api/server/data/', import.meta.url)
const store = new KnowledgeStore(await loadKnowledgeIndex(new URL('knowledge.json', root), true), root)
const knowledge = await store.snapshot()
const { retiredArticles, articleRedirects } = await import('./article-redirects.ts')
for (const route of [...retiredArticles, ...articleRedirects.keys()]) {
  assert.ok(!knowledge.articles.some(article => article.path === route + '/'), 'Obsolete source: ' + route)
}
console.log('Snapshot', knowledge.version)
await evaluateMcp(knowledge)
checkExamples(archive)
if (knowledge.version === archive.manifest.version) {
  for (const [chunkId, location] of Object.entries(archive.locations)) {
    const [source] = resolveSources(knowledge, [{ ...location, version: knowledge.version, chunkId }])
    assert.ok(source?.excerpt.includes(location.excerpt.replace(/^…|…$/g, '')), chunkId)
  }
  for (const task of Object.values(archive.records)) {
    const results = sectionSearch(knowledge, task.question, undefined, undefined, 'passage', archive.pool)
    assert.deepEqual(results.map(result => versionedSource(knowledge, result).chunkId), task.bm25)
  }
  console.log('Verified public retrieval records against the original passages')
} else console.log('Public retrieval records belong to another snapshot. Skipped live comparison.')
evaluateDecisions(knowledge)
const comparisons = await evaluateComparisons(knowledge, {
  signal: new AbortController().signal,
  prices: { AI_INPUT_CNY_PER_MILLION: 2, AI_OUTPUT_CNY_PER_MILLION: 8 },
  review: async () => ({ action: 'lookup', input: 120, output: 2 }),
})
for (const row of comparisons.filter(row => row.method === 'review')) {
  assert.equal(row.complete, row.answerable ?? true, row.question)
  assert.equal(row.calls, row.answerable === undefined ? 0 : 1)
  assert.equal(row.tools, row.calls)
  assert.equal(row.reason, row.answerable === false ? 'empty' : 'complete')
  assert.ok(!row.wrong)
}
// Recheck the public counts with a deterministic lookup, without claiming a new model run.
const groups = [
  comparisons.filter(row => row.answerable === undefined),
  comparisons.filter(row => row.answerable !== undefined && !row.held),
  comparisons.filter(row => row.held),
  comparisons,
]
const counts = groups.map(group => ['single', 'fixed', 'review'].map(method =>
  group.filter(row => row.method === method && row.complete).length))
assert.deepEqual(counts, [[1, 3, 3], [0, 0, 1], [0, 0, 3], [1, 3, 7]])
assert.deepEqual(crossScores.slice(1).map(row => row.slice(1).map(Number)), counts)
assert.ok(gate(comparisons).eligible)
assert.ok(!gate(comparisons.map(r => ({ ...r, elapsed: 5001 }))).eligible)
assert.ok(!gate(comparisons.map(r => ({ ...r, wrong: true }))).eligible)
console.log('Verified fixed comparisons, citation conditions and absent sources with a stub decision')
await evaluateDiscovery(store)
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
// The old chapter-only fixture cannot identify which of the passages was used.
const exampleRequest = '能举个更简单的例子吗？'
assert.match(resolveReading(knowledge, exampleRequest, { previousSources: [promise] }).notice ?? '', /重新选择/)
const promiseRef = sourceReference(resolveReading(knowledge, 'Promise 链里少写一个 return 会怎样？', {}).reading.sources[0])
const turns = [
  [exampleRequest, { previousSources: [promiseRef] }, [promise]],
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

await evaluateFollowups(store, [...questions, ...reworded])
for (const [term, slug, quote] of frontendCases) {
  const path = '/posts/frontend/' + slug + '/'
  assert.equal(searchRows(articleRows, term)[0]?.article.path + '/', path, term)
  for (const enhanced of [true, false]) {
    const [hit] = findArticles(knowledge, '有哪些关于 ' + term + ' 的文章？', enhanced)
    assert.equal(hit?.path, path, term)
    assert.ok(hit.anchor && hit.excerpt.includes(quote), term)
    assert.ok(findArticle(path).sections.some(s => s.anchor === hit.anchor && s.text.includes(quote)), term)
  }
}

// Validate the actual public snapshot, including both reading and practice targets.
const { tasks, bridges, terms, diagnosisTarget } = await import('../shared/ai/study.ts')
const { studyRequest, stepsFor } = await import('../src/lib/ai/learning.ts')
const exercise = studyRequest('我知道 RAG 流程，分不清没找到原文和引用错了')?.plan
assert.equal(exercise?.topic, 'diagnosis')
assert.equal(exercise.level, 'familiar')
assert.equal(studyRequest('我只有五分钟', undefined, undefined, exercise)?.plan.minutes, 5)
assert.equal(studyRequest('先看原理', undefined, undefined, exercise)?.plan.practice, false)
assert.equal(studyRequest('给我出道题', diagnosisTarget)?.plan?.topic, 'diagnosis')
const [{ article: source, anchor: original }] = stepsFor(exercise)
assert.ok(topicArticle(source.path.slice('/posts/'.length)).sections.some(s => s.anchor === original))
for (const question of [
  'RAG 引用错位是什么意思？', 'RAG 短练习只要纯文字', '我想练习 RAG 向量检索', '想练习 storage',
  '给我找一篇 RAG 练习文章', '我有基础，规划十分钟的 RAG 学习路线，先练习', '练习图书馆管理系统',
]) assert.notEqual(studyRequest(question)?.plan?.topic, 'diagnosis', question)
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
