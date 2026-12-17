import { test, expect } from './fixtures'
import type { Page } from '@playwright/test'

test.use({ mockApi: false, reducedMotion: 'reduce' })
const path = '/posts/js_core/'

async function openLesson(page: Page) {
  await page.goto(path)
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
}

test('the combined article includes anchored explanations and worked answers in static HTML', async ({ request }) => {
  const response = await request.get(path)
  expect(response.ok()).toBe(true)
  const body = await response.text()
  expect(body).toContain('JavaScript 的底层逻辑')
  expect(body).toContain('A → B → C → D → F → E')
  for (let index = 0; index <= 14; index++) expect(body).toContain(`id="heading-${index}"`)
})

test('readers can predict, step through and run the two browser queues', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await openLesson(page)
  const first = page.getByRole('region', { name: '推演题一' })
  const second = page.getByRole('region', { name: '推演题二' })
  await expect(page.getByRole('button', { name: '交互阅读' })).toHaveAttribute('aria-pressed', 'true')
  await first.getByText('先猜一下输出顺序').click()
  for (const letter of ['A', 'C', 'B', 'D', 'E']) await first.getByRole('button', { name: letter, exact: true }).click()
  await first.getByRole('button', { name: '检查预测' }).click()
  await expect(first.getByText(/从第 2 项重新想一想/)).toBeVisible()
  await first.getByRole('button', { name: '下一步' }).click()
  await expect(first.locator('dd[aria-live]')).toHaveText("console.log('A')")
  await page.getByRole('button', { name: '直接阅读' }).click()
  await expect(first).toBeHidden()
  await expect(page.getByText('A → B → C → D → E', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '交互阅读' }).click()
  await expect(first.getByText(/你的预测：A → C → B → D → E/)).toBeVisible()
  await expect(first.locator('dd[aria-live]')).toHaveText("console.log('A')")
  await first.getByRole('button', { name: '浏览器实际运行' }).click()
  await expect(first.getByText('真实运行输出：A → B → C → D → E', { exact: true })).toBeVisible()
  await first.getByRole('slider').press('Home')
  await first.getByRole('button', { name: '播放' }).click()
  await first.getByRole('button', { name: '暂停' }).click()
  await first.getByRole('slider').press('End')
  await expect(first.getByRole('button', { name: '重播' })).toBeVisible()
  await page.getByText('如果 C 执行时又添加了一个 F 呢？').click()
  for (let count = 0; count < 7; count++) await second.getByRole('button', { name: '下一步' }).click()
  await expect(second.getByText('D → F', { exact: true })).toBeVisible()
  await second.getByRole('button', { name: '浏览器实际运行' }).click()
  await expect(second.getByText('真实运行输出：A → B → C → D → F → E', { exact: true })).toBeVisible()
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
  await second.scrollIntoViewIfNeeded()
  await page.screenshot({ path: testInfo.outputPath('event-loop-lesson.png'), animations: 'disabled' })
})

test('DOM writes and browser frame samples tell different parts of the story', async ({ page }) => {
  await openLesson(page)
  const opening = page.getByRole('region', { name: '浏览器渲染实验' })
  await opening.getByRole('button', { name: '微任务完成' }).click()
  await expect(opening.getByLabel('DOM 状态记录')).toContainText('「搜索中…」')
  await expect(opening.getByLabel('DOM 状态记录')).toContainText('「完成」')
  await expect(opening.getByText('0 次', { exact: true })).toBeVisible()
  const experiment = page.getByRole('region', { name: '浏览器渲染实验' })
  await experiment.getByRole('button', { name: '连续计算' }).click()
  await expect(experiment.getByText('0 次', { exact: true })).toBeVisible()
  await experiment.getByRole('button', { name: '分批计算' }).click()
  await expect(experiment.getByText(/[1-9]\d* 次/)).toBeVisible()
  await expect(experiment.getByLabel('DOM 状态记录')).toContainText('「完成」')
  await experiment.getByRole('button', { name: /点一下计数/ }).click()
  await expect(experiment.getByRole('button', { name: '点一下计数（1）' })).toBeVisible()
  await expect(page.locator('#heading-14')).toHaveText(/DOM 改了/)
})

test('exercise help uses the article API and falls back to the authored hint', async ({ page }) => {
  await openLesson(page)
  const panel = page.getByRole('region', { name: '推演题一' })
  await panel.getByText('AI 点拨', { exact: true }).click()
  await panel.getByRole('button', { name: '给我一点提示' }).click()
  await expect(panel.getByText(/先找出当前脚本/)).toBeVisible()
  await expect(panel.getByText('演示提示 ·', { exact: false })).toHaveCount(0)
  await expect(panel.getByRole('link', { name: '回到原文' })).toHaveAttribute('href', '#heading-8')

  await page.route('**/api/articles/event-loop/help', route => route.fulfill({
    contentType: 'text/event-stream',
    headers: { 'x-vercel-ai-ui-message-stream': 'v1' },
    body: 'data: {"type":"error","errorText":"回复中断"}\n\ndata: [DONE]\n\n',
  }), { times: 1 })
  await panel.getByLabel('写下你的推理').fill('我以为登记回调时就会打印 C。')
  await panel.getByRole('button', { name: '看看我的推理' }).click()
  await expect(panel.getByRole('alert')).toContainText('作者提示')
  await panel.getByRole('button', { name: '浏览器实际运行' }).click()
  await expect(panel.getByText('真实运行输出：A → B → C → D → E', { exact: true })).toBeVisible()
})

test('previous article links preserve read mode and point to the corresponding section', async ({ page }) => {
  await page.goto(path + 'event_loop/?mode=read#heading-14')
  await expect(page).toHaveURL(path + '?mode=read#heading-14')
  await expect(page.getByRole('button', { name: '直接阅读' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#heading-14')).toBeInViewport()
  await expect(page.getByRole('region', { name: '浏览器渲染实验' })).toBeHidden()
  await page.goto(path + 'closure/#heading-5')
  await expect(page).toHaveURL(path + '#heading-15')
  await expect(page.locator('#heading-15')).toBeInViewport()
})
