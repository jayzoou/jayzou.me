import type { Page, Locator } from '@playwright/test'
import { test, expect } from './fixtures'

const url = '/posts/frontend/click-to-screen/'
const lab = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
async function press(root: Page | Locator, name: string) {
  await root.getByRole('button', { name, exact: true }).click()
}
async function open(page: Page, path = url) {
  await page.goto(path)
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
}

test.use({ reducedMotion: 'reduce' })
test.afterEach(async ({ page }) => {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
})

test('one click passes through data, element text and screen at different moments', async ({ page }) => {
  await open(page)
  const shop = lab(page, '阿橘的小店')
  const replay = lab(page, '一次点击的慢动作')
  await press(shop, '加一罐')
  await expect(shop).toContainText('¥24')
  await press(shop, '放慢刚才的点击')
  await expect(replay).toBeInViewport()
  await expect(replay).toContainText('Vue 3 实测')
  const counts = replay.locator('.cs-columns b')
  await expect(counts).toHaveText(['2', '1', '1'])
  await press(replay, '下一步')
  await expect(replay.getByRole('status')).toContainText('排队')
  await press(replay, 'Vue')
  await expect(counts).toHaveText(['2', '2', '1'])
  await press(replay, '浏览器')
  await press(replay, '布局')
  await expect(replay).toContainText('占位')
  await replay.getByRole('slider').press('End')
  await expect(counts).toHaveText(['2', '2', '2'])
  await press(replay, '上一步')
  await expect(counts).toHaveText(['2', '2', '1'])
  await press(page, '不一定')
  await expect(lab(page, '判断画面')).toContainText('答对了')
  await press(replay, '重置')
  await expect(counts).toHaveText(['1', '1', '1'])
  await press(shop, '重置购物车')
  await expect(shop).toContainText('¥12')
})

test('three writes produce one or three Vue updates and both can be scrubbed', async ({ page }) => {
  await open(page, url + '#heading-3')
  const batch = lab(page, '一次加三罐')
  const current = batch.locator('[role="row"][aria-current="step"]').getByRole('cell')
  await expect(batch).toContainText('Vue 3 实测')
  await press(batch, '1 次')
  await expect(batch).toContainText('猜对了')
  await expect(current).toHaveText(['更新完成', '4', '4', '1 次'])
  await press(batch, '上一步')
  await expect(current).toHaveText(['写入 3', '4', '1', '0 次'])
  await expect(batch).toContainText('商品行 × 1')
  await press(batch, '下一步')
  await press(batch, '每次等更新')
  await expect(batch).toContainText('Vue 3 实测')
  await expect(current).toHaveText(['更新完成', '4', '4', '3 次'])
  await press(batch, '上一步')
  await expect(current).toHaveText(['写入 3', '4', '3', '2 次'])
  await press(batch, '重置')
  await press(batch, '一次加 3 罐')
  await expect(batch.getByRole('status')).toContainText('组件更新了 3 次')
})

test('the pending text can be skipped by Vue, skipped by the screen, or displayed', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 650 })
  await open(page, url + '#heading-4')
  const order = lab(page, '消失的结算中')
  await press(order, '提交订单')
  await expect(order.getByText('跳过', { exact: true })).toHaveCount(1)
  await expect(order.getByRole('status')).toContainText('DOM 里出现过')
  await press(order, '立即完成')
  await expect(order.getByText('跳过', { exact: true })).toHaveCount(2)
  await press(order, '等订单返回')
  await expect(order.getByText('跳过', { exact: true })).toHaveCount(0)
  await expect(order.getByRole('status')).toContainText('看见了')
  const slider = order.getByRole('slider')
  await slider.press('Home')
  for (let i = 0; i < 3; i++) await slider.press('ArrowRight')
  await expect(order.getByRole('button', { name: '结算中' })).toBeVisible()
  await press(page, '拆开这个数字')
  await expect(lab(page, '拆开这个数字')).toContainText('<b>4</b>')
})

test('share only the chosen experiment and restore it paused, including a decrease', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.clipboard, 'writeText', { value: () => Promise.reject(new Error('Denied')) })
  })
  await open(page, url + '?unrelated=private')
  const shop = lab(page, '阿橘的小店')
  await press(shop, '加一罐')
  await press(shop, '加一罐')
  await press(shop, '减一罐')
  const replay = lab(page, '一次点击的慢动作')
  await press(replay, 'Vue')
  async function restore(region: Locator) {
    await press(region, '分享这一刻')
    const link = await region.getByLabel('回放链接').inputValue()
    expect(link).not.toContain('unrelated')
    await open(page, link)
    await expect(region).toBeInViewport()
    await expect(region.getByRole('button', { name: '暂停' })).toHaveCount(0)
  }
  await restore(replay)
  await expect(replay.locator('.cs-columns b')).toHaveText(['2', '2', '3'])
  const batch = lab(page, '一次加三罐')
  await press(batch, '每次等更新')
  await press(batch, '一次加 3 罐')
  await restore(batch)
  await expect(batch.getByRole('status')).toContainText('组件更新了 3 次')
  const order = lab(page, '消失的结算中')
  await press(order, '等订单返回')
  await press(order, '下一步')
  await restore(order)
  await expect(order.getByRole('button', { name: '等订单返回' })).toHaveAttribute('aria-pressed', 'true')
  await expect(order.getByRole('slider')).toHaveValue('1')
  await open(page, url + '?replay=click.9-1.9#heading-2')
  await expect(replay.locator('.cs-columns b')).toHaveText(['1', '1', '1'])
})

test('the three tutorials open their stage and return to the same passage', async ({ page }) => {
  for (const [path, text, back, moment] of [
    ['js_core/#heading-14', '把一次点击完整放慢', 'JavaScript', '函数改了数量'],
    ['vue/#heading-5', '对比两种加三罐的写法', 'Vue', '数据又变了'],
    ['vue/#heading-8', '看看 Vue 前后还发生了什么', 'Vue', 'DOM 已经改好'],
    ['frontend/rendering/#heading-26', '从点击开始，追踪这一帧', '浏览器', '浏览器准备画面'],
  ]) {
    await open(page, '/posts/' + path)
    const entry = page.getByRole('link', { name: new RegExp(text) })
    await entry.scrollIntoViewIfNeeded()
    await entry.click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('一次点击是怎样变成画面的')
    await expect(page.getByRole('status').filter({ hasText: moment })).toBeInViewport()
    await press(page, '返回 ' + back + ' 教程')
    await expect(page).toHaveURL('/posts/' + path)
    await expect(entry).toBeInViewport()
  }
})

test('late Vue experiments keep the tutorial return link in place', async ({ page }) => {
  const path = '/posts/vue/#heading-8'
  const chunk = '**/mountExperiments-*.js'
  const loading = page.waitForRequest(chunk)
  let resume!: () => void
  const gate = new Promise<void>(resolve => { resume = resolve })
  await page.route(chunk, async route => {
    await gate
    await route.continue()
  })
  const entry = page.getByRole('link', { name: /看看 Vue 前后还发生了什么/ })
  const documentTop = () => entry.evaluate(el => el.getBoundingClientRect().top + window.scrollY)
  const cart = page.getByRole('button', { name: '阿橘汽水加一' })
  let placeholder: number
  try {
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    await loading
    await page.evaluate(() => document.fonts.ready)
    await expect(cart).toHaveCount(0)
    placeholder = await documentTop()
  } finally {
    resume()
  }
  await expect(cart).toBeVisible()
  expect(Math.abs(await documentTop() - placeholder)).toBeLessThanOrEqual(2)

  await entry.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
  const offset = () => entry.evaluate(el => el.getBoundingClientRect().top)
  const before = await offset()
  await entry.click()
  await press(page, '返回 Vue 教程')
  await expect(page).toHaveURL(path)
  await expect(cart).toBeVisible()
  await expect(entry).toBeInViewport()
  await expect.poll(async () => Math.abs(await offset() - before)).toBeLessThanOrEqual(2)
})

test('read mode keeps code and anchors, and a hidden replay stops', async ({ page }) => {
  await open(page, url + '?mode=read#heading-3')
  const replay = lab(page, '一次点击的慢动作')
  await expect(replay).toHaveCount(0)
  await expect(page.locator('#heading-3')).toBeInViewport()
  await expect(page.locator('main pre.shiki')).toHaveCount(3)
  await expect(page.getByRole('button', { name: '复制代码' })).toHaveCount(3)
  await press(page, '交互阅读')
  await press(replay, '播放')
  await expect(replay.getByRole('slider')).toHaveValue('1')
  await press(replay, '暂停')
  await press(replay, '播放')
  await press(page, '直接阅读')
  await press(page, '交互阅读')
  await expect(replay.getByRole('button', { name: '播放' })).toBeVisible()
  await expect(replay.getByRole('slider')).toHaveValue('1')
})
