import { test, expect } from '@playwright/test'
import { lessons } from '../src/course'
import { matches, relation, resolveUnit, unitValue } from '../src/practice/links'
import { offline, withCatalog } from '../src/practice/store'

test('完整标识、旧别名、改名、停用和同名私人题各自独立', () => {
  const index = offline(true)
  const rows = index.questions
  expect(new Set(lessons.map(unitValue)).size).toBe(lessons.length)
  expect(resolveUnit('stream')?.uid).toBe('reliable-chat/stream')
  expect(resolveUnit('python-lab/stream')?.id).toBe('stream')
  expect(rows.every(q => relation(q).effective)).toBe(true)
  const original = rows.find(q => q.id === 'agent-host-boundary')!
  const renamed = { ...original, id: 'personal-id', title: '改过的题名' }
  const changed = rows.map(q => q === original ? renamed : q)
  expect(withCatalog({ ...index, questions: changed }).questions).toEqual(changed)
  expect(matches(renamed, 'research-agent/hosts', 'guard-call')).toBe(true)
  const rest = rows.filter(q => q !== original)
  expect(withCatalog({ ...index, questions: rest, retired: [original.id] }).questions).toHaveLength(rest.length)
  const privateRow = { ...original, contentId: undefined, id: 'mine' }
  expect(withCatalog({ ...index, questions: [...rest, privateRow] }).questions).toHaveLength(rows.length)
  expect(relation(privateRow).effective).toBeUndefined()
  expect(relation({ ...renamed, unit: 'unknown' }).effective).toBeUndefined()
  expect(relation({ ...renamed, unit: '' }).effective).toBeUndefined()
  expect(() => withCatalog({ ...index, questions: [...rows, renamed] })).toThrow(/冲突/)
})

test('专题、同一实作的多道题与到期复习共用关联，保留个人修改、历史和排期', async ({ page }) => {
  const id = 'agent-host-boundary'
  const key = 'jay.practice.v1.' + id
  const row = offline(true).questions.find(q => q.id === id)!
  const entry = {
    question: { ...row, title: '我的边界题', answer: '原答', revision: 'v1', reviewAt: 123, schedule: 'sprint',
      favorite: true, assistant: {}, note: '个人复盘', savedAnswers: [{ title: '旧问', answer: '旧答', createdAt: 1 }] },
    attempts: [{ answer: '旧复练', createdAt: 2, kind: 'due' }],
  }
  await page.goto('/')
  await page.evaluate(([k,v]) => localStorage.setItem(k,v), [key, JSON.stringify(entry)])
  const got = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)!), key)
  await page.goto('/projects/?lesson=guard-call')
  await page.getByRole('link', { name: '本实作的闭卷练习与复习' }).click()
  await expect(page.locator('.p-rows button')).toHaveCount(2)
  await expect(page.locator('.pick-title').first()).toHaveText('我的边界题')
  await page.goto('/courses/research-agent/hosts/')
  await page.getByRole('button', { name: '练习相关面试题' }).click()
  await expect(page.locator('.answer-card h2')).toHaveText('我的边界题')
  await page.getByRole('button', { name: '返回当前课节' }).click()
  await page.getByRole('link', { name: '本节题库与复习' }).click()
  await page.getByRole('button', { name: /今日复习/ }).click()
  await expect(page.locator('.p-rows button')).toHaveCount(1)
  await expect(page.locator('.answer-card h2')).toHaveText('我的边界题')
  expect(await got()).toEqual(entry)
  const edit = '/practice/?id=' + id + '&mode=edit'
  await page.goto(edit)
  const other = await page.context().newPage()
  await other.goto(edit)
  for (const p of [page, other]) await p.getByText('我的学习记录', { exact: true }).click()
  const unit = page.getByLabel('关联课节')
  await expect(unit.locator('option')).toHaveCount(lessons.length + 2)
  await unit.selectOption('python-lab/stream')
  await expect(page.locator('.answer-card a[href="/courses/python-lab/stream/"]')).toBeVisible()
  await other.getByLabel('关联课节').selectOption('stream')
  await expect(other.locator('.answer-card')).toContainText('另一个窗口已更新')
  expect((await got()).question.unit).toBe('python-lab/stream')
  await other.close()
  await unit.selectOption('')
  await expect(page.locator('.answer-card')).toContainText('已更新关联课节')
  await page.reload()
  await expect(page.locator('.answer-card h2')).toHaveText('我的边界题')
  await expect(page.locator('.answer-card a[href^="/courses/"]')).toHaveCount(0)
  await page.getByText('我的学习记录', { exact: true }).click()
  await expect(unit).toHaveValue('')
  await unit.selectOption('@inherit')
  await expect(page.locator('.answer-card a[href="/courses/research-agent/hosts/"]')).toBeVisible()
  const latest = await got()
  expect(latest.question.revision).not.toBe('v1')
  expect(latest).toEqual({ ...entry, question: { ...entry.question, customUnit: false, revision: latest.question.revision } })
})

test('旧筛选、无效入口和损坏的存储不会误选或覆盖', async ({ page }) => {
  await page.goto('/practice/?unit=stream')
  await expect(page.locator('.p-rows button')).toHaveCount(3)
  await page.reload()
  await expect(page.locator('.p-rows button')).toHaveCount(3)
  await page.goto('/practice/?id=absent')
  await expect(page.getByRole('alert')).toContainText('停用')
  await expect(page.locator('.answer-card')).toHaveCount(0)
  await page.goto('/projects/?lesson=absent')
  await expect(page.getByRole('alert')).toContainText('没有找到')
  const key = 'jay.practice.v1.day1-history'
  await page.evaluate(k => localStorage.setItem(k, '{bad'), key)
  await page.goto('/practice/')
  await expect(page.getByRole('alert')).toContainText('原记录保留')
  expect(await page.evaluate(k => localStorage.getItem(k), key)).toBe('{bad')
})
