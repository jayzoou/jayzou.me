import { test, expect } from '@playwright/test'
import { learningLinks, publicPaths, projectPathFor, blindPathFor } from '../../shared/ai/learningLinks'

const blog = 'http://127.0.0.1:5173'
test('公开路径在课节、实作和整理页都能回到文章，不带个人参数或来源', async ({ page }) => {
  const unexpected: string[] = []
  page.on('request', r => {
    if (r.url().includes('/api/') || r.url().startsWith(blog)) unexpected.push(r.url())
  })
  for (const route of publicPaths) {
    const back = 'a[href="' + blog + route.article + '"][rel="noreferrer"]'
    await page.goto(route.lesson)
    await expect(page.locator(back).first()).toBeVisible()
    if (route.task) {
      await page.goto(projectPathFor(route.task))
      await expect(page.locator(back)).toBeVisible()
    }
    if (!route.question) continue
    await expect(page.locator('a[href="' + blindPathFor(route.question) + '"]').first()).toBeAttached()
    await page.goto('/practice/?id=' + route.question + '&mode=edit&private=do-not-forward')
    await expect(page.locator('.answer-card ' + back)).toBeVisible()
    await expect(page.locator('.answer-card a[href="' + route.lesson + '"]').first()).toBeAttached()
  }
  expect(unexpected).toEqual([])
})

test('共享实作保留默认问题，专题可从闭卷回课，明确取消后不再推荐原文', async ({ page }) => {
  const { hosts } = learningLinks
  await page.goto(projectPathFor(hosts.task))
  await expect(page.locator('a[href*="id=agent-loop-receipt"]').first()).toBeVisible()
  await page.locator('a[href="' + blindPathFor(hosts.question) + '"]').click()
  const reading = page.locator('.answer-card a[href="' + blog + hosts.article + '"]')
  await expect(page.getByLabel('本次闭卷回答')).toBeVisible()
  await expect(reading).toHaveCount(0)
  await page.getByLabel('本次闭卷回答').fill('先检查候选的来源。')
  await page.getByRole('button', { name: '对照答案' }).click()
  await expect(reading).toBeVisible()
  await page.getByRole('button', { name: '整理答案' }).click()
  await page.getByText('我的学习记录', { exact: true }).click()
  await page.getByLabel('关联课节').selectOption('')
  await expect(page.locator('.answer-card')).toContainText('已更新关联课节')
  await expect(reading).toHaveCount(0)
  await page.reload()
  await expect(page.locator('.record-book')).toContainText('先检查候选的来源。')
  await expect(reading).toHaveCount(0)
})
