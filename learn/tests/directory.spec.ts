import { expect, test, type Page } from '@playwright/test'
import { courseGroups, lessons, studioIds } from '../src/course'

const chat = 'jay.learn.reliable-chat.v1'
const guide = 'jay.learn.grounded-answers.v1'
const python = 'jay.learn.python-lab.v1'
const blank = { visited: [], tried: [], solved: [], review: [] }
async function go(page: Page, url: string) {
  await page.goto(url)
  await expect(page.locator('#root[data-ready]')).toBeAttached()
}
const raw = (page: Page, key: string) => page.evaluate(k => localStorage.getItem(k), key)
const load = async (page: Page, key: string) => JSON.parse(await raw(page, key) ?? 'null')
const seed = (page: Page, key: string, data: unknown) =>
  page.evaluate(([k, value]) => localStorage.setItem(k, value), [key, JSON.stringify(data)])

test('10 组 43 节可直达，32 节专题只在明确操作后记录已读完', async ({ page }) => {
  test.setTimeout(90000)
  expect(courseGroups).toHaveLength(10)
  expect(lessons).toHaveLength(43)
  expect(studioIds.size).toBe(30)
  await go(page, '/')
  await expect(page.locator('#directory a[data-lesson]')).toHaveCount(43)
  const topics = lessons.filter(u => u.renderer !== 'project')
  expect(topics).toHaveLength(32)
  for (const unit of topics) {
    await go(page, unit.path)
    const key = 'jay.learn.' + unit.group + '.v1'
    const bar = page.locator('.study-strip')
    await expect(bar).toHaveAttribute('data-lesson', unit.uid)
    const before = await load(page, key)
    expect(before.visited.at(-1)).toBe(unit.id)
    expect(before.completed ?? []).not.toContain(unit.id)
    expect(before.tried).not.toContain(unit.id)
    await bar.getByRole('button', { name: '标记已读完' }).click()
    await expect(bar.getByRole('button', { name: '已读完', exact: true })).toBeDisabled()
    const after = await load(page, key)
    expect(after.completed.filter((id: string) => id === unit.id)).toHaveLength(1)
    expect(after.solved).toEqual([])
  }
  await go(page, '/backup/')
  await expect(page.getByText('课程进度', { exact: true })).toBeVisible()
})

test('知识库保持 5/5，选学单列，不虚构访问日期或跨课顺序', async ({ page }) => {
  await go(page, '/')
  const ids = ['import','search','request','citations','verify']
  const legacy = { ...blank, visited: ids, solved: ids, review: ['search'] }
  await seed(page, guide, legacy)
  await seed(page, chat, { ...blank, visited: ['stream'], independent: 0 })
  await seed(page, python, { ...blank, visited: ['tools'], lastStudied: 200 })
  await go(page, '/')
  await expect(page.locator('.resume-project')).toHaveCount(2)
  await expect(page.getByText('5 / 5 已答对')).toBeVisible()
  expect(await load(page, guide)).toEqual(legacy)
  await go(page, '/courses/grounded-answers/versions/')
  await page.getByRole('button', { name: '标记已读完' }).click()
  await go(page, '/courses/grounded-answers/')
  await expect(page.getByText('5 / 5 已答对')).toBeVisible()
  await expect(page.getByText(/选学 · 旧回答的出处 · 已读完/)).toBeVisible()
  expect(await load(page, guide)).toMatchObject({ solved: ids, review: ['search'], completed: ['versions'] })
  expect(await load(page, chat)).toEqual({ ...blank, visited: ['stream'], independent: 0 })
})

test('同名课节隔离，复习、实验和下一节分开，概览不抢位置', async ({ page }) => {
  await go(page, '/courses/reliable-chat/stream/')
  const untouched = await raw(page, chat)
  await go(page, '/courses/python-lab/stream/')
  await page.getByRole('button', { name: '标记复习' }).click()
  await page.getByRole('button', { name: '断开', exact: true }).click()
  expect(await load(page, python)).toMatchObject({ tried: ['stream'], review: ['stream'], solved: [] })
  await go(page, '/courses/interview-coach/')
  await go(page, '/')
  await expect(page.locator('.resume-project')).toHaveAttribute('href', '/courses/python-lab/stream/')
  await page.locator('.resume-project').click()
  await page.getByRole('button', { name: '标记已读完' }).click()
  await go(page, '/')
  await expect(page.locator('.resume-project')).toHaveAttribute('href', '/courses/python-lab/client/')
  expect(await raw(page, chat)).toBe(untouched)
  expect((await load(page, python)).visited).toEqual(['stream'])
})

test('损坏、未知和冲突的本地进度不会被页面覆盖', async ({ page }) => {
  await go(page, '/')
  const unknown = { ...blank, visited: ['future'], custom: 3 }
  await seed(page, python, unknown)
  await go(page, '/courses/python-lab/stream/')
  await expect(page.getByText(/进度无法安全写入/)).toBeVisible()
  expect(await load(page, python)).toEqual(unknown)
  await seed(page, python, blank)
  await go(page, '/courses/python-lab/tools/')
  const concurrent = { ...blank, visited: ['client'], completed: ['client'] }
  await seed(page, python, concurrent)
  await page.getByRole('button', { name: '标记已读完' }).click()
  await expect(page.getByText(/进度无法安全写入/)).toBeVisible()
  expect(await load(page, python)).toEqual(concurrent)
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('jay.held.v1.')))).toBe(true)
})
