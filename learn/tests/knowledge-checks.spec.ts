import { expect, test } from '@playwright/test'
import { evidenceUnits } from '../src/evidencePaths'
import { relation } from '../src/practice/links'

test('评测先隔离金标，换题和重置不会带入评分依据', async ({ page }) => {
  await page.goto(evidenceUnits[2].path + '#gold')
  const panel = page.locator('#gold')
  for (const name of ['查询改写', '缓存命中', '生成提示']) {
    await panel.getByRole('button', { name }).click()
    await expect(panel.locator('strong')).toContainText(name + '读到了评分依据')
    await expect(panel.locator('[aria-live]')).toContainText('G7')
  }
  await panel.getByText('重置样例').click()
  await expect(panel.locator('[aria-live]')).not.toContainText('G7')
  await expect(panel.locator('[aria-live]')).toContainText('18 点')
  await expect(panel.locator('strong')).toContainText('可以送评')
})

test('按身份和入口计数，额度恢复不解除在途保护', async ({ page }) => {
  await page.goto(evidenceUnits[1].path + '#limits')
  const panel = page.locator('#limits')
  await expect(panel).toContainText('15/15')
  await panel.getByText('身份 B').click()
  await expect(panel).toContainText('允许进入重操作')
  await panel.getByText('登录入口').click()
  await expect(panel).toContainText('20/20')
  await expect(panel).toContainText('429')
  await panel.getByRole('button', { name: '第 60 秒' }).click()
  await expect(panel).toContainText('19/20')
  await panel.getByText('提问或上传').click()
  await panel.getByText('身份 A').click()
  await expect(panel).toContainText('14/15')
  await panel.getByRole('checkbox').check()
  await expect(panel.locator('strong')).toContainText('上次任务仍在运行')
  await panel.getByRole('checkbox').uncheck()
  await expect(panel.locator('strong')).toContainText('允许进入')
})

test('撤权与删除都禁止读取旧内容，公告仍可检索', async ({ page }) => {
  await page.goto(evidenceUnits[0].path + '#removal')
  const panel = page.locator('#removal')
  const results = panel.locator('[aria-live]')
  await expect(results).toContainText('旧消息 · 指南 v1')
  for (const name of ['撤销读者权限', '删除指南']) {
    await panel.getByText(name).click()
    await expect(results).toContainText('新检索 · 公告')
    await expect(results).not.toContainText('指南 v')
    await expect(results.locator('p').filter({ hasText: '不可读' })).toHaveCount(3)
    await expect(results).toContainText(name === '删除指南' ? '0 版' : '2 版')
    await panel.getByRole('checkbox').check()
    await expect(results).toContainText('验证失败')
    await expect(results).toContainText('缓存预览 · 指南 v1')
    await panel.getByRole('checkbox').uncheck()
    await expect(results).not.toContainText('验证失败')
  }
  await page.reload()
  await expect(results).toContainText('缓存编号回查 · 指南 v1')
})

test('图的实体误合并和增量残留可以独立复现，保留其他文档的来源', async ({ page }) => {
  await page.goto(evidenceUnits[3].path + '#graph-update')
  const panel = page.locator('#graph-update')
  const result = panel.locator('[aria-live]')
  const facts = result.locator('ul').first()
  await expect(facts).toContainText('需要登录 · 乙1、甲1')
  await panel.getByText('相似就合并').click()
  await expect(result).toContainText('实体误合并')
  await expect(facts).toContainText('客服工作台 → 提供接口')
  await panel.getByText('只合并明确别名').click()
  for (const name of ['更新甲', '删除甲']) {
    await panel.getByRole('button', { name, exact: true }).click()
    await panel.getByText('只追加新关系').click()
    await expect(result).toContainText('不一致')
    await expect(facts).toContainText('10%')
    await panel.getByText('先撤下甲的旧来源').click()
    await expect(facts).not.toContainText('甲1')
    await expect(facts).toContainText('需要登录 · 乙1')
    await expect(facts.locator('li').filter({ hasText: '20%' })).toHaveCount(name === '更新甲' ? 1 : 0)
    await expect(result).toContainText('全量重建一致')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
})

test('共享实作有专题入口，回课锚点只用于对应的公开关联', async ({ page }) => {
  for (const [task, id, anchor] of [
    ['measure-proof', 'rag-encoder-cutover', 'migration'],
    ['next-search', 'rag-graph-displacement', 'graph'],
  ]) {
    const q = { id: 'private-id', contentId: id }
    const path = evidenceUnits[3].path + '#' + anchor
    expect(relation(q).effective?.path).toBe(path)
    expect(relation({ ...q, customUnit: true, unit: '' }).effective).toBeUndefined()
    expect(relation({ ...q, customUnit: true, unit: 'search' }).effective?.path).toBe('/courses/grounded-answers/search/')
    await page.goto('/projects/?lesson=' + task)
    await expect(page.getByText('专题闭卷练习')).toHaveAttribute('href', '/practice/?id=' + id + '&mode=blind')
    await page.locator('a[href="' + path + '"]').first().click()
    await expect(page.locator('#' + anchor)).toBeInViewport()
    if (anchor === 'migration') await expect(page.locator('details#migration')).toHaveAttribute('open', '')
    await page.locator('a[href*="id=' + id + '"]').first().click()
    await page.getByLabel('本次闭卷回答').fill('核对各阶段的原始证据')
    await page.getByRole('button', { name: '对照答案' }).click()
    await expect(page.locator('.answer-card a[href="' + path + '"]').first()).toBeVisible()
  }
})
