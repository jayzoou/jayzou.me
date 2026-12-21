import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rename, rm, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { watchBlogWriting } from '../src/blogWriting.js'

test('only article saves signal writing, including atomic replacements and standalone Index lessons', async t => {
  const posts = await mkdtemp(join(tmpdir(), 'jay-blog-writing-'))
  t.after(() => rm(posts, { recursive: true, force: true }))
  const category = join(posts, 'notes')
  const draft = join(category, 'draft.mdx')
  await mkdir(category)
  await mkdir(join(posts, 'lesson'))
  await writeFile(draft, 'old')
  const earlier = new Date(Date.now() - 1000)
  await utimes(draft, earlier, earlier)
  assert.equal(watchBlogWriting(join(posts, 'missing'), []), undefined)
  const signal = watchBlogWriting(posts, ['/posts/lesson/'])
  assert.ok(signal)
  t.after(signal.close)
  assert.equal(signal.read(), false)
  for (const file of ['Index.mdx', 'notes/Index.mdx', 'notes/.tmp.mdx', 'notes/data.json', 'notes/photo.png']) {
    await writeFile(join(posts, file), 'ignored')
  }
  await wait(360)
  assert.equal(signal.read(), false)
  async function expectSave(now: number) {
    for (let i = 0; i < 60 && !signal?.read(now); i++) await wait(50)
    assert.equal(signal?.read(now), true)
  }
  await writeFile(draft, 'new')
  await expectSave(Date.now())
  const expired = Date.now() + 300_010
  assert.equal(signal.read(expired), false)
  await wait(50)
  await writeFile(join(category, '.replace'), 'replacement')
  await rename(join(category, '.replace'), draft)
  await expectSave(expired)
  signal.close()
  assert.equal(signal.read(), false)
  const lesson = watchBlogWriting(posts, ['/posts/lesson/'])
  assert.ok(lesson)
  t.after(lesson.close)
  await wait(30)
  await writeFile(join(posts, 'lesson', 'Index.mdx'), 'a standalone lesson')
  for (let i = 0; i < 60 && !lesson.read(); i++) await wait(50)
  assert.equal(lesson.read(), true)
  assert.equal(signal.read(), false)
})
