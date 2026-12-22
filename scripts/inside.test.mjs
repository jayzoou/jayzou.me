import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { getArticle } from '../src/content/catalog.ts'
import { parts, groups, locations, findParts } from '../src/component/inside/inventory.ts'
import { questions, sourceTitle } from '../src/component/inside/evidence.ts'

const root = new URL('../', import.meta.url)
const read = path => readFileSync(new URL(path, root), 'utf8')

test('每个零件的编号、分享地址、源码和文章入口都能核验', () => {
  assert.equal(parts.length, 96)
  assert.equal(new Set(parts.map(p => p.id)).size, parts.length)
  assert.equal(new Set(parts.map(p => p.no)).size, parts.length)
  assert.deepEqual(new Set(parts.map(p => p.no[0])), new Set(Object.keys(groups)))
  for (const part of parts) {
    assert.match(part.id, /^[a-z][a-z0-9-]*$/)
    assert.ok(part.files.length > 0 && part.answer.trim() && part.tags.trim(), part.no)
    for (const file of part.files) {
      assert.ok(!file.includes('..') && statSync(new URL(file, root)).isFile(), file)
    }
  }
  for (const link of Object.values(locations)) {
    const path = link.split('#')[0]
    if (path.startsWith('/posts/') && path !== '/posts/') assert.equal(getArticle(path)?.status, 'published', path)
  }
})

test('代码样本、标题和组件调用来自简明 JavaScript，支持句仍在对应的章节中', () => {
  const mdx = read('pages/posts/js_core/Index.mdx')
  const code = read('src/component/posts/js-core/counter.ts').trim().replace(/^export /, '')
  assert.ok(mdx.includes(code))
  assert.ok(read('pages/inside/Index.mdx').includes(code))
  assert.ok(mdx.includes(sourceTitle) && mdx.includes('<Counters />'))
  for (const q of questions) {
    const section = mdx.split('id="heading-' + q.section + '"')[1].split('<Heading')[0]
    assert.ok(section.startsWith('>' + q.heading + '<'), q.heading)
    assert.ok(section.replaceAll('`', '').includes(q.quote), q.label)
  }
})

test('从功能、技术、路径都能找到零件，SSE 不会误匹配 AssetTally', () => {
  assert.equal(findParts('代码示例', '')[0].id, 'highlight')
  assert.equal(findParts('流式输出', '')[0].id, 'stream')
  assert.equal(findParts('sse', '')[0].id, 'stream')
  assert.equal(findParts('SSE', '').some(p => p.id === 'assets'), false)
  assert.ok(findParts('Shiki', '').some(p => p.id === 'reply-code'))
  assert.ok(findParts('Worker', 'D').some(p => p.id === 'training'))
  assert.equal(findParts('Worker compiler.worker.ts', '')[0].id, 'compiler')
})

test('没有页内示例的问题有具体落点，原文实验可检索且指向已发布的文章片段', async () => {
  const { notesFor } = await import('../src/component/inside/scenes.ts')
  const other = parts.filter(part => !notesFor(part).length)
  const visits = other.filter(part => typeof part.target === 'object')
  assert.deepEqual(other.filter(part => !visits.includes(part)).map(p => p.no), ['I03', 'I04', 'I05'])
  assert.equal(visits.filter(p => p.target.kind === '拆开看看').length, 5)
  assert.equal(visits.filter(p => p.target.kind === '站内功能').length, 4)
  const labs = findParts('原文实验', '')
  assert.equal(labs.length, 17)
  assert.deepEqual(labs, visits.filter(p => p.target.kind === '原文实验'))
  for (const { no, target } of visits) {
    assert.ok(target.title.trim() && target.hint.trim(), no)
    if (target.kind !== '原文实验') continue
    const { pathname, hash } = new URL(target.to, 'https://jayzou.me')
    assert.equal(getArticle(pathname)?.status, 'published', no)
    assert.ok(hash.length > 1, no)
  }
  assert.equal(findParts('代理把文字攒到最后', '')[0]?.id, 'proxy')
})

test('每项体验都能从相关示例直接进入，同页的补充入口不重复', async () => {
  const { notes, nextSteps } = await import('../src/component/inside/scenes.ts')
  const destinations = new Map(parts.filter(p => typeof p.target === 'object').map(p => [p.id, p.target]))
  const featured = new Set()
  for (const note of notes) {
    const steps = nextSteps(note)
    if (!note.next) {
      assert.deepEqual(steps, [], note.id)
      continue
    }
    assert.equal(steps[0]?.id, note.next.id, note.id)
    featured.add(steps[0].id)
    assert.equal(new Set(steps.map(s => s.id)).size, steps.length, note.id)
    for (const step of steps) {
      assert.equal(step.target, destinations.get(step.id), step.id)
      assert.ok(step.action.trim() && notes.some(n => n.scene === note.scene && n.next?.id === step.id), note.id)
    }
  }
  assert.deepEqual(featured, new Set(destinations.keys()))
})

test('八组功能完整覆盖 96 问，首页的文章与项目动态可以共用一个问题', async () => {
  const { directory, notes, scenes, notesFor } = await import('../src/component/inside/scenes.ts')
  assert.equal(directory.length, 8)
  assert.deepEqual(directory.flatMap(group => group.items.map(item => item.id)).sort(), parts.map(p => p.id).sort())
  assert.equal(new Set(notes.map(n => n.id)).size, notes.length)
  for (const [id, scene] of Object.entries(scenes)) {
    assert.ok(notes.some(n => n.scene === id && n.id === scene.start))
  }
  for (const note of notes) {
    const entry = parts.find(p => notesFor(p).includes(note))
    assert.ok(entry, note.id)
  }
  assert.deepEqual(notesFor(parts.find(p => p.no === 'A04')).map(n => n.id), ['git', 'activity'])
  assert.equal(findParts('代码高亮', '')[0].id, 'highlight')
  assert.ok(findParts('SSE', '').some(p => p.id === 'activity'))
})

test('示例按栏目完整分组，每页只标注三到五处，站内入口保持有效', async () => {
  const { chapters, scenes, notes } = await import('../src/component/inside/scenes.ts')
  assert.deepEqual(chapters.flatMap(group => group.pages).sort(), Object.keys(scenes).sort())
  assert.equal(notes.length, 69)
  assert.equal(notes.find(note => note.id === 'vectors')?.question, 'catalog')
  assert.equal(new Set(notes.map(note => note.question ?? note.id)).size, 67)
  for (const [key, scene] of Object.entries(scenes)) {
    const entries = notes.filter(note => note.scene === key)
    assert.ok(entries.length >= 3 && entries.length <= 5, scene.title)
    if (scene.href.startsWith('/posts/')) {
      const url = new URL(scene.href, 'https://jayzou.me')
      if (url.pathname !== '/posts/') assert.equal(getArticle(url.pathname)?.status, 'published', scene.href)
    }
  }
})

test('全景和两条演示里的技术都能继续进入真实示例', async () => {
  const { techs, exampleFor, journeys } = await import('../src/component/inside/techMap.ts')
  const { notes } = await import('../src/component/inside/scenes.ts')
  assert.equal(new Set(techs.map(t => t.id)).size, techs.length)
  for (const tech of techs) {
    assert.ok(notes.some(note => note.id === exampleFor(tech.id)), tech.name)
  }
  for (const steps of Object.values(journeys)) {
    for (const step of steps) assert.ok(techs.some(tech => tech.id === step.id), step.label)
  }
})
