import { expect, test } from './fixtures'

const base = '/posts/algorithm/'
const slugs = ['greedy', 'backtracking', 'dynamic-programming']
const experiments = ['自己换一张票', '沿着一种选法试下去', '从这一行起，最多还能拿几分？']

test('a retired page explains the removal and links to both collections', async ({ page }) => {
  for (const path of [base + 'hash/', base + 'asymptotic_notation/', '/posts/design_patterns/adapter/']) {
    await page.goto(path)
    await expect(page.getByRole('heading')).toHaveText('这篇文章已下线')
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
    await expect(page.getByRole('link', { name: '全部文章' })).toHaveAttribute('href', '/posts/?view=list')
    await expect(page.getByRole('link', { name: '项目页' })).toHaveAttribute('href', '/projects/')
  }
})

test('a reader can exchange a ticket, undo a branch and compare tied scores', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 650 })
  await page.goto(base)
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const panel = (index: number) => page.getByRole('region', { name: experiments[index - 1] })
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await panel(1).getByRole('button', { name: /魔术/ }).click()
  await panel(1).getByRole('button', { name: /相声.*可加/ }).click()
  await expect(panel(1).getByRole('status')).toContainText('4 场')
  await panel(1).getByRole('button', { name: /民谣/ }).click()
  await expect(panel(1).getByRole('status')).toContainText('魔术、民谣、摇滚')
  await button('恢复原票').click()
  await expect(panel(1).getByRole('status')).toContainText('话剧、杂技、摇滚')

  const solve = panel(2).locator('summary')
  await solve.click()
  await expect(panel(2)).toContainText('共 24 种')
  await button('看话剧').click()
  await expect(panel(2).getByRole('status')).toContainText('待选　杂技、摇滚')
  await solve.click()
  await expect(panel(2)).toContainText('最高 16 分')
  for (const choice of ['退一步', '不看话剧', '看魔术', '不看相声', '看民谣', '看摇滚']) await button(choice).click()
  await expect(panel(2).getByRole('status')).toContainText('已选 17 分')
  await button('重来').click()
  await expect(button('看话剧')).toBeVisible()
  for (const show of ['话剧', '魔术', '相声', '民谣', '杂技', '摇滚']) await button('不看' + show).click()
  await expect(panel(2).getByRole('status')).toContainText('一场都不看')

  const result = panel(3).getByRole('status')
  await expect(result).toContainText('17 分')
  await button('6 分').click()
  await expect(result).toContainText('看话剧 16 分，不看话剧 15 分')
  await button('7 分').click()
  await expect(result).toContainText('看不看话剧都行')
  await button('直接阅读').click()
  await expect(panel(3)).toBeHidden()
  await button('交互阅读').click()
  await expect(button('7 分')).toHaveAttribute('aria-pressed', 'true')
  await button('8 分').click()
  await expect(result).toContainText('从魔术开始')
})

test('direct reading can start mid-article and continue without experiments or a horizontal scroll', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 650 })
  for (const [i, slug] of slugs.entries()) {
    await page.goto(base + slug + '/?mode=read#heading-2')
    await expect(page.getByRole('button', { name: '直接阅读' })).toHaveAttribute('aria-pressed', 'true')
    const anchor = '#heading-' + (2 + 3 * i)
    await expect(page).toHaveURL(base + '?mode=read' + anchor)
    await expect(page.locator(anchor)).toBeInViewport()
    await expect(page.getByRole('region', { name: experiments[i] })).toBeHidden()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
  }
})
