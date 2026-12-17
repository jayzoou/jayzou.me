import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures'

test.use({ reducedMotion: 'reduce' })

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
    first: ['保存文章', '模拟保存失败'], firstResult: ['保存失败', '红色叉号 · 无关闭按钮'],
    changed: ['保存文章', '模拟保存失败', '模拟修改资料失败', '模拟上传头像失败'],
    before: [['上传头像失败', '红色叉号 · 无关闭按钮'], ['修改资料失败', '红色叉号 · 无关闭按钮'], ['保存失败', '红色叉号 · 有关闭按钮']],
    after: [['上传头像失败', '红色叉号 · 有关闭按钮'], ['修改资料失败', '红色叉号 · 有关闭按钮'], ['保存失败', '红色叉号 · 有关闭按钮']],
    checkpoint: { afterAction: 1, before: ['文章已保存', '绿色对勾 · 3 秒后消失'], after: ['文章已保存', '绿色对勾 · 3 秒后消失'] },
    applicationAnchor: 4, lastAnchor: 6,
  },
  {
    slug: 'singleton', label: '登录弹窗',
    first: ['点击登录', '关闭登录框'], firstResult: ['当前可见', '0 个'],
    changed: ['点击登录', '关闭登录框', '收藏文章', '关闭登录框', '发表评论'],
    before: [['创建数量', '3 个'], ['历次打开的编号', '1 → 2 → 3'], ['当前可见', '1 个']],
    after: [['创建数量', '1 个'], ['历次打开的编号', '1 → 1 → 1'], ['当前可见', '1 个']],
    checkpoint: { afterAction: 4, before: ['当前可见', '0 个'], after: ['当前可见', '0 个'] },
    applicationAnchor: 4, lastAnchor: 6,
  },
  {
    slug: 'observer', label: '视频通知',
    first: ['小明关注 Jay', '小红关注 Jay', '发布第一集'], firstResult: ['小明收到', '第一集'],
    changed: ['小明关注 Jay', '小红关注 Jay', '发布第一集', '小明取消关注', '发布第二集'],
    before: [['小明收到', '第一集、第二集'], ['小红收到', '第一集、第二集'], ['当前粉丝', '1 人']],
    after: [['小明收到', '第一集'], ['小红收到', '第一集、第二集'], ['当前粉丝', '1 人']],
    checkpoint: { afterAction: 3, before: ['当前粉丝', '2 人'], after: ['当前粉丝', '2 人'] },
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
    first: ['打开商品页', '打开购物车'], firstResult: ['购物车', '杯子 · 29.9 元'],
    changed: ['切到新接口', '打开商品页', '打开购物车'],
    before: [['购物车', '名称和价格缺失'], ['接口字段', 'title、priceInCents'], ['商品页', '杯子 · 29.9 元']],
    after: [['购物车', '杯子 · 29.9 元'], ['接口字段', 'title、priceInCents'], ['商品页', '杯子 · 29.9 元']],
    applicationAnchor: 5, lastAnchor: 6,
  },
  {
    slug: 'decorator', label: '奶茶点单',
    first: ['加珍珠'], firstResult: ['总价', '12 元'],
    changed: ['加珍珠', '加椰果', '再加一份珍珠'],
    before: [['总价', '菜单上没有这个组合'], ['点单', '原味奶茶 + 珍珠 + 椰果 + 珍珠']],
    after: [['总价', '17 元'], ['点单', '原味奶茶 + 珍珠 + 椰果 + 珍珠']],
    checkpoint: { afterAction: 2, before: ['总价', '15 元'], after: ['总价', '15 元'] },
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
    await expect(scene(page, 'initial').locator('details pre code')).toBeVisible()
    await run(initial, article.first)
    await checkRows(initial, [article.firstResult])
    if (article.firstExcludes) await expect(initial.getByText(article.firstExcludes, { exact: true })).toHaveCount(0)

    await continueFrom(page, 'initial')
    const challenge = scene(page, 'challenge').getByRole('region', { name: article.label })
    await expect(scene(page, 'idea')).toBeHidden()
    await run(challenge, article.changed)
    await checkRows(challenge, article.before)

    await continueFrom(page, 'challenge')
    await expect(scene(page, 'idea').locator('pre code').last()).toBeVisible()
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
    if (article.slug === 'decorator') {
      const order = page.getByRole('region', { name: '自己配一杯' })
      await run(order, ['加布丁（4 元）', '加布丁（4 元）', '加珍珠（2 元）'])
      await expect(order.getByRole('status')).toHaveText('原味奶茶 + 布丁 + 布丁 + 珍珠，共 20 元，包了 3 层')
      await run(order, ['重新点单'])
      await expect(order.getByRole('status')).toHaveText('原味奶茶，共 10 元，包了 0 层')
    }
    const answers = scene(page, 'practice').locator('.lesson-choices').getByRole('button')
    await answers.first().click()
    await expect(scene(page, 'practice').getByRole('status').filter({ has: page.locator('.bench-feedback') })).not.toBeEmpty()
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
