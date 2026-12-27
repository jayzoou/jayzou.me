import { expect, test } from './fixtures'

const path = '/posts/frontend/react-deferred-list/'

test('从前端话题打开搜索框，读出回显与列表各自提交过的词', async ({ page }) => {
  await page.goto('/posts/?topic=frontend')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  await page.getByRole('link', { name: /^React 怎样让输入框先响应/ }).first().click()
  await expect(page).toHaveURL(path)
  const lab = page.getByRole('region', { name: '回显和列表何时提交' })
  const input = lab.getByRole('textbox', { name: '搜索' })
  const rows = lab.getByRole('log').locator(':scope > div')
  for (const mode of ['一起更新', 'useDeferredValue', 'useTransition', '防抖 250 ms']) {
    await lab.getByRole('button', { name: mode, exact: true }).click()
    await expect(input).toHaveValue('')
    await input.pressSequentially('r')
    await expect(lab.getByText(/6000 条/)).toBeVisible()
    await lab.getByRole('region', { name: '搜索结果' }).scrollIntoViewIfNeeded()
    await expect(lab.getByText(/^Rust ·/).first()).toBeInViewport()
    await input.pressSequentially('e')
    await expect(lab.getByText(/4000 条/)).toBeVisible()
    await expect(lab.getByText(/^Rust ·/)).toHaveCount(0)
    await expect(rows).toHaveCount(mode === '一起更新' ? 2 : 4)
    if (mode !== '一起更新') {
      await expect(rows.nth(2).locator('span')).toHaveText([/\d/, 're', 'r', '跳过列表'])
    }
    await expect(rows.last().locator('span')).toHaveText([/\d/, 're', 're', '重新筛选'])
  }
  await input.fill('rea')
  await lab.getByRole('button', { name: '清空', exact: true }).click()
  await expect(rows).toHaveCount(0)
  await expect(input).toHaveValue('')
})

test('第二个字母揭示了数组复用和跳过列表的区别，定时器读取真实快照', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.goto(path + '?mode=read#heading-3')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  await expect(page.locator('#heading-3')).toBeInViewport()
  await expect(page.getByRole('log')).toHaveCount(0)
  await page.getByRole('button', { name: '交互阅读' }).click()
  const lab = page.getByRole('region', { name: '旧列表又算了一遍吗' })
  for (const mode of ['只用 useMemo', 'memo + 新对象', 'memo + 字符串']) {
    await lab.getByRole('button', { name: mode, exact: true }).click()
    await lab.getByRole('button', { name: '填入 r', exact: true }).click()
    await expect(lab.getByText(/6000 条/)).toBeVisible()
    await lab.getByRole('button', { name: '填入 re', exact: true }).click()
    await expect(lab.getByText(/4000 条/)).toBeVisible()
    const echo = lab.getByRole('log').locator(':scope > div').nth(2)
    await expect(echo.locator('span')).toHaveText([/\d/, 're', 'r', mode === 'memo + 字符串' ? '跳过列表' : '复用数组'])
  }
  const timer = page.getByRole('region', { name: '定时器读到了哪一版' })
  for (const mode of ['分给各行', '集中在父组件']) {
    await timer.getByRole('button', { name: mode }).click()
    await timer.getByRole('textbox').fill('rea')
    await expect(timer.getByText(/1000 条/)).toBeVisible()
    await expect(timer.getByRole('log').getByText('定时器')).toHaveCount(1)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('Worker 和主线程搜到同样的笔记，缩小挂载窗口后仍可滚到最后一条', async ({ page }) => {
  await page.goto(path + '#heading-6')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const lab = page.getByRole('region', { name: '同一批结果，挂载多少行' })
  const viewport = lab.getByRole('region', { name: '已排序的笔记' })
  const rows = viewport.locator(':scope > div > div')
  const search = lab.getByRole('button', { name: '搜索 re' })
  await search.click()
  await expect(rows).toHaveCount(4000)
  const first = await rows.first().innerText()
  const last = await rows.last().innerText()
  await lab.getByRole('button', { name: 'Worker', exact: true }).click()
  await lab.getByRole('button', { name: '只挂载窗口' }).click()
  await search.click()
  await expect(rows).toHaveCount(7)
  await expect(rows.first()).toHaveText(first)
  await viewport.evaluate(node => { node.scrollTop = 360 })
  await expect(lab.getByText(/第 9 到 17 行/)).toBeVisible()
  await viewport.evaluate(node => { node.scrollTop = node.scrollHeight })
  await expect(rows.last()).toHaveText(last)
  await expect(rows).toHaveCount(7)
  await lab.getByRole('button', { name: '清空记录' }).click()
  await expect(viewport).toHaveCount(0)
})
