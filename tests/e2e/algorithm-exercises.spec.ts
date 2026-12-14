import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'

async function openExercise(page: Page, slug: string, name: string) {
  await page.goto(`/posts/algorithm/${slug}/`)
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const exercise = page.getByRole('region', { name, exact: true })
  await expect(exercise).toBeVisible()
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
  return exercise
}

test('compare four orders, change input size and put two keys in the same bucket', async ({ page }) => {
  const count = await openExercise(page, 'frequency_count', '逐次比较')
  for (let i = 0; i < 10; i++) await count.getByRole('button', { name: '比较一次' }).click()
  await expect(count.getByRole('status')).toContainText('map 回调 4 次，编号比较 10 次')
  const growth = await openExercise(page, 'asymptotic_notation', '增长曲线')
  await growth.getByRole('slider').press('End')
  await expect(growth.getByText('n² = 10000')).toBeVisible()
  await page.goto('/posts/algorithm/hash/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  for (const name of ['先试试跳过见过的编号', '同一个编号，也可以换成刚收到的记录', '对照两种写法怎样处理 A02', '换成别的业务判断一次', '比较两条记录的版本，再更新同一个编号']) {
    await page.getByRole('button', { name }).click()
  }
  const buckets = page.getByRole('region', { name: '分配抽屉' })
  for (const id of ['A02', 'A03', 'A12']) await buckets.getByRole('button', { name: '放入 ' + id }).click()
  await expect(buckets.getByRole('status')).toContainText('A02、A12（冲突')
})

test('moving the window changes the sum and expires an old maximum', async ({ page }) => {
  const sum = await openExercise(page, 'sliding_window', '三天合计')
  await sum.getByRole('slider').press('ArrowRight')
  await expect(sum.getByRole('status')).toContainText('减去 3，加上 8。5 + 2 + 8 = 15')
  const max = await openExercise(page, 'monotonic_queue', '最高销售额')
  await max.getByRole('slider').press('End')
  await expect(max.getByRole('status')).toContainText('8 已过期')
  await expect(max.getByRole('status')).toContainText('最高 6 万元')
})

test('compare serial uploads and solve several waiting days with one warmer day', async ({ page }) => {
  const uploads = await openExercise(page, 'stack_practice', '上传时间线')
  await expect(uploads.getByRole('status')).toHaveText('总计 8 秒')
  await uploads.getByRole('slider').press('Home')
  await expect(uploads.getByRole('status')).toHaveText('总计 23 秒')
  const days = await openExercise(page, 'stack_advanced', '等待升温')
  const record = days.getByRole('button', { name: '记下今天' })
  const pop = days.getByRole('button', { name: '划掉最后一天' })
  for (const button of [record, record, pop, record, pop, pop]) await button.click()
  await expect(days.getByRole('status')).toContainText('第 1 天等了 3 天')
})

test('return from recursive calls, change insertion order and select the top three', async ({ page }) => {
  const calls = await openExercise(page, 'recursion', '调用栈')
  for (let i = 0; i < 9; i++) await calls.getByRole('button', { name: '下一步' }).click()
  await expect(calls.getByRole('status')).toContainText('公司返回 9')
  const tree = await openExercise(page, 'tree_binary', '插入数字')
  for (const value of '1234567') await tree.getByRole('button', { name: value, exact: true }).click()
  await expect(tree.getByRole('status')).toContainText('树高 7 层')
  await tree.getByRole('button', { name: '从中间开始' }).click()
  await expect(tree.getByRole('status')).toContainText('树高 3 层')
  const podium = await openExercise(page, 'heap', '保留前三名')
  const keep = podium.getByRole('button', { name: '留下' })
  const skip = podium.getByRole('button', { name: '跳过' })
  for (const button of [keep, keep, keep, skip, keep, keep]) await button.click()
  await expect(podium.getByRole('status')).toContainText('堆顶 88')
  await podium.getByRole('button', { name: '换个顺序' }).click()
  await keep.click()
  await keep.click()
  await expect(podium.getByRole('status')).toContainText('85 上浮到堆顶')
})
