import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import test from 'node:test'
import { auditCatalog } from './lib/catalog.mjs'
import rehypeHeadings from './rehype-headings.ts'
import { articleTopics, articleMethods, topicMap, seriesCatalog, readingGroups as blog } from '../src/content/catalog.ts'
import { projects } from '../src/content/projectGroups.ts'

function fixture(t) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'jayzou-catalog-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(path.join(root, 'pages/posts/notes'), { recursive: true })
  writeFileSync(path.join(root, 'pages/posts/notes/Index.mdx'), '# Notes')
  writeFileSync(path.join(root, 'pages/posts/notes/hello.mdx'), '# Hello')
  return root
}
const article = { path: '/posts/notes/hello', title: 'Hello', description: 'Intro', status: 'published', publicationOrder: 1 }
const category = { id: 'notes', path: '/posts/notes', label: 'Notes', section: 'blog', articles: [article] }

test('valid catalog covers published pages and source-free planned topics', t => {
  const root = fixture(t)
  assert.deepEqual(auditCatalog({ root, categories: [{ ...category, articles: [article, { ...article, path: '/posts/notes/future', status: 'planned' }] }] }), [])
})

test('the reading list and RSS need a unique publication order for each published post', t => {
  const root = fixture(t)
  writeFileSync(path.join(root, 'pages/posts/notes/next.mdx'), '# Next')
  const audit = publicationOrder => auditCatalog({ root, categories: [{ ...category, articles: [
    article, { ...article, path: '/posts/notes/next', publicationOrder },
  ] }] })
  assert.deepEqual(audit(2), [])
  for (const order of [undefined, 0, 1, 1.5]) assert.match(audit(order).join(' '), /publicationOrder/)
})

test('published aliases identify one article even with different spaces and full-width letters', t => {
  const root = fixture(t)
  writeFileSync(path.join(root, 'pages/posts/notes/next.mdx'), '# Next')
  const audit = name => auditCatalog({ root, categories: [{ ...category, articles: [
    { ...article, aliases: ['AI 助手'] },
    { ...article, path: '/posts/notes/next', title: 'Next', publicationOrder: 2, aliases: [name] },
  ] }] })
  assert.deepEqual(audit('语序实验'), [])
  assert.match(audit('ａｉ助手').join(' '), /duplicate alias/)
  assert.match(audit('  ').join(' '), /empty or duplicate alias/)
})

test('multiple articles can share one topic, but methods and article nicknames cannot become map nodes', t => {
  const root = fixture(t)
  writeFileSync(path.join(root, 'pages/posts/notes/next.mdx'), '# Next')
  const first = { ...article, topics: { rag: 3 } }
  const audit = extras => auditCatalog({ root, articleTopics, articleMethods, categories: [{ ...category, articles: [
    first, { ...first, path: '/posts/notes/next', title: 'Next', publicationOrder: 2, ...extras },
  ] }] })
  assert.deepEqual(audit({ methods: { experiment: 1 } }), [])
  assert.match(audit({ point: { label: '星号' } }).join(), /obsolete point/)
  assert.match(audit({ methods: { rag: 3 } }).join(), /invalid method rag/)
  assert.match(audit({ methods: { experiment: 0 } }).join(), /invalid method experiment/)
  assert.match(audit({ topics: { experiment: 3 } }).join(), /primary topic/)
})

test('the topic map uses distinct, populated technical filters and usable slider pairs', () => {
  const root = process.cwd()
  const audit = extra => auditCatalog({ root, categories: blog, articleTopics, articleMethods, topicMap, seriesCatalog, ...extra }).join()
  assert.equal(audit({}), '')
  const extra = label => ({ articleTopics: { ...articleTopics, extra: { label } } })
  assert.match(audit(extra('Ｒ ａ ｇ')), /duplicate filter label/)
  assert.match(audit(extra('对照实验')), /duplicate filter label/)
  assert.match(audit(extra('   ')), /empty or duplicate filter label/)
  assert.match(audit(extra('还没有文章')), /no published article for extra/)
  assert.match(audit({ articleMethods: { ...articleMethods, rag: { label: '另一种方法' } } }), /duplicate filter id/)
  for (const id of ['tools', 'experiment', 'unknown']) {
    assert.match(audit({ topicMap: { ...topicMap, north: [id] } }), /invalid or duplicate map topic/)
  }
  assert.match(audit({ topicMap: { ...topicMap, axes: [['english', 'tools'], topicMap.axes[1]] } }), /no intersection/)
})

test('published topics have valid weights and link to existing projects', t => {
  const root = fixture(t)
  const audit = topics => auditCatalog({ root, articleTopics, categories: [{ ...category, articles: [{ ...article, topics }] }] })
  assert.deepEqual(audit({ codex: 3, coding: 1 }), [])
  assert.match(audit({}).join(), /primary topic/)
  assert.match(audit({ codex: 3, missing: 1 }).join(), /invalid topic missing/)
  assert.match(audit({ agent: 3, tools: 4 }).join(), /invalid topic tools/)
  const projectIds = new Set(projects.map(project => project.id))
  assert.equal(projectIds.size, projects.length)
  for (const topic of Object.values(articleTopics)) if (topic.project) assert.ok(projectIds.has(topic.project), topic.project)
})

test('missing, duplicated and stale metadata fail with useful diagnostics', t => {
  const root = fixture(t)
  const errors = auditCatalog({ root, categories: [{ ...category, articles: [
    { ...article, path: '/posts/notes/missing', title: '' },
    { ...article, path: '/posts/notes/missing' },
    { ...article, status: 'planned' },
    { ...article, path: '/posts/notes/reserved', status: 'reserved' },
  ] }] }).join('\n')
  assert.match(errors, /needs a title and description/)
  assert.match(errors, /duplicate article path/)
  assert.match(errors, /has no MDX source/)
  assert.match(errors, /already has an MDX source/)
  assert.match(errors, /needs a reason/)
  assert.match(auditCatalog({ root, categories: [{ ...category, articles: [] }] }).join('\n'), /missing catalog metadata/)
})

test('heading IDs are stable, preserve explicit IDs and avoid collisions', () => {
  const heading = (name, id) => ({ type: 'element', tagName: name, properties: id ? { id } : {}, children: [] })
  const tree = { type: 'root', children: [heading('h1'), heading('h2', 'heading-0'), heading('h3'), heading('h4')] }
  rehypeHeadings()(tree)
  assert.deepEqual(tree.children.map(node => node.properties.id), ['heading-0-1', 'heading-0', 'heading-2', undefined])
  rehypeHeadings()(tree)
  assert.deepEqual(tree.children.map(node => node.properties.id), ['heading-0-1', 'heading-0', 'heading-2', undefined])
})

test('series keep their original article paths but need a definition, short topic and consistent category', t => {
  const root = fixture(t)
  const seriesCatalog = { intro: { title: 'Intro', description: 'A short series' } }
  const chapter = { ...article, series: { id: 'intro', topic: 'One' } }
  const other = { ...category, id: 'other', path: '/posts/other' }
  mkdirSync(path.join(root, 'pages/posts/other'))
  writeFileSync(path.join(root, 'pages/posts/other/Index.mdx'), '# Other')
  const audit = (series, extras = []) => auditCatalog({ root, seriesCatalog, categories: [
    { ...category, articles: extras }, { ...other, articles: [{ ...article, series }] },
  ] })
  assert.deepEqual(audit(chapter.series), [])
  assert.match(audit({ ...chapter.series, id: 'missing' }).join('\n'), /invalid series/)
  assert.match(audit({ ...chapter.series, topic: '' }).join('\n'), /invalid series/)
  assert.match(audit(chapter.series, [{ ...chapter, path: '/posts/notes/future', status: 'planned' }]).join('\n'), /multiple categories/)
})

test('an index article replaces its listing only when it is the sole published destination', t => {
  const root = fixture(t)
  const standalone = { ...article, path: category.path }
  const audit = (articles, navigation = false) => auditCatalog({ root, categories: [{ ...category, articles, navigation }] })
  assert.match(audit([standalone, article]).join('\n'), /standalone article/)
  assert.deepEqual(audit([standalone, { ...article, status: 'reserved', reason: 'Preserve legacy URL' }]), [])
  rmSync(path.join(root, 'pages/posts/notes/hello.mdx'))
  assert.match(audit([standalone, { ...article, status: 'planned' }]).join('\n'), /standalone article/)
  assert.deepEqual(audit([standalone], true), [])
  assert.match(audit([{ ...standalone, status: 'planned' }]).join('\n'), /standalone article/)
  assert.deepEqual(audit([standalone]), [])
})
