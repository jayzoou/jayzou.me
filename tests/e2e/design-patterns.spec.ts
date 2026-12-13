import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures'

const category = '/posts/design_patterns/'
type ExpectedRow = readonly [label: string, value: string]
type Checkpoint = { afterAction: number; before: ExpectedRow; after: ExpectedRow }

const cases: readonly {
  slug: string
  label: string
  first: readonly string[]
  firstResult: ExpectedRow
  firstExcludes?: string
  changed: readonly string[]
  before: readonly ExpectedRow[]
  after: readonly ExpectedRow[]
  checkpoint?: Checkpoint
  applicationAnchor: number
  lastAnchor: number
}[] = [
  {
    slug: 'strategy', label: '配送账单',
    first: ['结算 80 元普通配送', '结算 80 元加急配送'], firstResult: ['应付总额', '92 元'],
    firstExcludes: '改加急费要动哪里',
    changed: ['结算 120 元普通配送', '结算 80 元加急配送', '结算 80 元到店自提'],
    before: [['改加急费要动哪里', '结账函数的加急分支'], ['运费', '0 元'], ['应付总额', '80 元']],
    after: [['改加急费要动哪里', '加急配送规则'], ['运费', '0 元'], ['应付总额', '80 元']],
    checkpoint: { afterAction: 2, before: ['应付总额', '96 元'], after: ['应付总额', '96 元'] },
    applicationAnchor: 6, lastAnchor: 8,
  },
  {
    slug: 'factory', label: '提示预览',
    first: ['在编辑页保存', '在设置页保存'], firstResult: ['设置页提示时长', '2 秒'],
    changed: ['把提示默认值改成 3 秒', '在编辑页保存', '在设置页保存'],
    before: [['设置页提示时长', '2 秒'], ['编辑页提示时长', '3 秒']],
    after: [['设置页提示时长', '3 秒'], ['编辑页提示时长', '3 秒']],
    applicationAnchor: 4, lastAnchor: 6,
  },
  {
    slug: 'singleton', label: '提示队列',
    first: ['先从正文发提示', '再从页头发提示'], firstResult: ['正文队列', '正文已保存'],
    changed: ['先从正文发提示', '再从页头发提示', '显示第一条提示', '显示第二条提示'],
    before: [['已显示顺序', '设置已保存 → 正文已保存']],
    after: [['已显示顺序', '正文已保存 → 设置已保存']],
    checkpoint: { afterAction: 3, before: ['已显示顺序', '设置已保存'], after: ['已显示顺序', '正文已保存'] },
    applicationAnchor: 4, lastAnchor: 6,
  },
  {
    slug: 'observer', label: '上传通知',
    first: ['完成第一次上传'], firstResult: ['列表刷新', '1 次'],
    firstExcludes: '谁管列表关闭',
    changed: ['完成第一次上传', '关闭文件列表', '完成第二次上传'],
    before: [['谁管列表关闭', '上传工具检查列表状态'], ['列表刷新', '1 次'], ['显示提示', '2 次']],
    after: [['谁管列表关闭', '列表在关闭时取消订阅'], ['列表刷新', '1 次'], ['显示提示', '2 次']],
    applicationAnchor: 4, lastAnchor: 11,
  },
  {
    slug: 'iterator', label: '订单逐条导出',
    first: ['导出第一条', '导出第二条', '导出第三条', '再取一条，检查结束'], firstResult: ['已导出', '订单 A → 订单 B → 订单 C'],
    firstExcludes: '谁负责换页',
    changed: ['导出第一条', '导出第二条', '导出第三条', '再取一条，检查结束'],
    before: [['谁负责换页', '导出页记页码和位置'], ['本次读取', '已导出完毕'], ['已读取的批次', '2 批']],
    after: [['谁负责换页', '迭代器记页码和位置'], ['本次读取', '已导出完毕'], ['已读取的批次', '2 批']],
    checkpoint: { afterAction: 2, before: ['已读取的批次', '1 批'], after: ['已读取的批次', '1 批'] },
    applicationAnchor: 4, lastAnchor: 10,
  },
  {
    slug: 'adapter', label: '商品接口',
    first: ['打开商品页', '打开购物车'], firstResult: ['购物车', '杯子'],
    changed: ['切到新接口', '打开商品页', '打开购物车'],
    before: [['购物车', '名称缺失'], ['接口字段', 'title'], ['商品页', '杯子']],
    after: [['购物车', '杯子'], ['接口字段', 'title'], ['商品页', '杯子']],
    applicationAnchor: 5, lastAnchor: 6,
  },
  {
    slug: 'decorator', label: '商品查询记录',
    first: ['在后台查杯子', '在客服页查杯子'], firstResult: ['客服页', '杯子'],
    firstExcludes: '客服页计时',
    changed: ['在后台查杯子', '在客服页查杯子'],
    before: [['客服页计时', '120 ms'], ['后台计时', '120 ms'], ['后台', '杯子 · 2 条日志'], ['客服页', '杯子 · 2 条日志']],
    after: [['客服页计时', '未计时'], ['后台计时', '120 ms'], ['后台', '杯子 · 2 条日志'], ['客服页', '杯子 · 2 条日志']],
    applicationAnchor: 5, lastAnchor: 11,
  },
  {
    slug: 'proxy', label: '商品查询',
    first: ['在商品页查杯子', '在购物车查杯子'], firstResult: ['累计读库次数', '2 次'],
    changed: ['在商品页查杯子', '在购物车查杯子', '在商品页查盘子'],
    before: [['累计读库次数', '3 次'], ['当前商品', '盘子']],
    after: [['累计读库次数', '2 次'], ['当前商品', '盘子']],
    checkpoint: { afterAction: 2, before: ['本次来源', '读取商品库'], after: ['本次来源', '复用缓存'] },
    applicationAnchor: 5, lastAnchor: 12,
  },
]

function scene(page: Page, beat: string) {
  return page.locator(`[data-lesson-beat="${beat}"]`)
}

async function continueFrom(page: Page, beat: string) {
  await scene(page, beat).locator('.lesson-choices').getByRole('button').click()
}

async function run(panel: Locator, actions: readonly string[]) {
  for (const action of actions) await panel.getByRole('button', { name: action, exact: true }).click()
}

async function checkRows(panel: Locator, expected: readonly ExpectedRow[]) {
  for (const [label, value] of expected) {
    const row = panel.getByText(label, { exact: true }).locator('..')
    await expect(row.getByRole('definition')).toHaveText(value)
  }
}

for (const article of cases) {
  test(`${article.slug} reproduces the changed requirement and compares the same operations`, async ({ page }) => {
    await page.goto(`${category}${article.slug}/`)
    await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
    await expect(scene(page, 'initial')).toBeHidden()
    await continueFrom(page, 'intro')
    const highlight = scene(page, 'intro').locator('mark').first()
    await expect(highlight).toBeVisible()
    await expect(highlight).toHaveCSS('background-color', 'rgba(255, 191, 112, 0.16)')
    await expect(highlight).toHaveCSS('color', 'rgb(255, 191, 112)')
    const initial = scene(page, 'initial').getByRole('region', { name: article.label })
    await expect(scene(page, 'challenge')).toBeHidden()
    await run(initial, article.first)
    await checkRows(initial, [article.firstResult])
    if (article.firstExcludes) await expect(initial.getByText(article.firstExcludes, { exact: true })).toHaveCount(0)

    await continueFrom(page, 'initial')
    const challenge = scene(page, 'challenge').getByRole('region', { name: article.label })
    await expect(scene(page, 'idea')).toBeHidden()
    await run(challenge, article.changed)
    await checkRows(challenge, article.before)

    await continueFrom(page, 'challenge')
    await expect(scene(page, 'idea').locator('pre code')).toBeVisible()
    await continueFrom(page, 'idea')
    const comparison = scene(page, 'compare').getByRole('region', { name: article.label })
    const before = comparison.getByRole('group', { name: '改写前' })
    const after = comparison.getByRole('group', { name: '改写后' })
    for (const [index, action] of article.changed.entries()) {
      await run(comparison, [action])
      if (article.checkpoint?.afterAction === index + 1) {
        await checkRows(before, [article.checkpoint.before])
        await checkRows(after, [article.checkpoint.after])
      }
    }
    await checkRows(before, article.before)
    await checkRows(after, article.after)
    await expect(before.getByRole('term').first()).toHaveText(article.before[0][0])
    await expect(after.getByRole('term').first()).toHaveText(article.after[0][0])
    await continueFrom(page, 'compare')
    await expect(scene(page, 'practice')).toBeVisible()
    const answers = scene(page, 'practice').locator('.lesson-choices').getByRole('button')
    await answers.first().click()
    await expect(scene(page, 'practice').getByRole('status')).not.toBeEmpty()
    await expect(scene(page, 'complete')).toBeHidden()
    await answers.last().click()
    await expect(scene(page, 'scenarios')).toBeFocused()
    await continueFrom(page, 'scenarios')
    await expect(scene(page, 'complete')).toBeFocused()
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
  })
}

test('switching modes preserves a partial comparison and replays from the same starting data', async ({ page }) => {
  await page.goto(`${category}proxy/`)
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  for (const beat of ['intro', 'initial', 'challenge', 'idea']) await continueFrom(page, beat)
  const comparison = scene(page, 'compare').getByRole('region', { name: '商品查询' })
  const names = ['在商品页查杯子', '在购物车查杯子', '在商品页查盘子']
  await run(comparison, names.slice(0, 1))
  await page.getByRole('button', { name: '直接阅读' }).click()
  await expect(comparison).toBeHidden()
  await expect(scene(page, 'compare').getByRole('row', { name: '购物车查杯子 2 1' })).toBeVisible()
  await page.getByRole('button', { name: '交互阅读' }).click()
  await run(comparison, names.slice(1))
  await comparison.getByRole('button', { name: '重跑这组操作' }).click()
  await expect(comparison.getByText('0 次', { exact: true })).toHaveCount(2)
  await run(comparison, names.slice(0, 1))
  await expect(comparison.getByText('1 次', { exact: true })).toHaveCount(2)
  await page.reload()
  await expect(scene(page, 'compare')).toBeVisible()
  await page.getByRole('button', { name: '从头来过' }).click()
  await expect(scene(page, 'initial')).toBeHidden()
  await continueFrom(page, 'intro')
  await expect(scene(page, 'initial').getByRole('button', { name: names[0] })).toBeVisible()
})

test('the earlier chapter links still open the complete articles', async ({ page }) => {
  for (const article of cases) {
    await page.goto(`${category}${article.slug}/#heading-${article.applicationAnchor}`)
    await expect(page.getByRole('button', { name: '直接阅读' })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator(`#heading-${article.applicationAnchor}`)).toBeInViewport()
    await expect(page.locator(`#heading-${article.lastAnchor}`)).toBeVisible()
    await expect(scene(page, 'initial').locator('details pre code')).toBeVisible()
    await expect(scene(page, 'compare').locator('details')).toHaveAttribute('open', '')
  }
})
