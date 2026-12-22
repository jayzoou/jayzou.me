import { expect, test, type Locator } from '@playwright/test'
import { learningLinks } from '../../shared/ai/learningLinks'
import data from '../src/research.json' with { type: 'json' }
import { relation } from '../src/practice/links'

const click = (panel: Locator, name: string) => panel.getByRole('button', { name, exact: true }).click()

test('同一版本只有一个租约，接管后旧提交失败，赢家重发也只记一份', async ({ page }) => {
  await page.goto(learningLinks.checkpoint.lesson + '?case=1&decision=1#checkpoint-check')
  const panel = page.locator('#checkpoint-check')
  const trace = panel.locator('[aria-live]')
  await click(panel, '甲领取')
  await click(panel, '乙领取')
  await expect(trace).toContainText('不能重复领取')
  await expect(trace).toContainText('已用 3/6')
  await click(panel, '前进 5 秒')
  await click(panel, '甲交回结果')
  await expect(trace).toContainText('租约已到期')
  await click(panel, '乙领取')
  await click(panel, '甲交回结果')
  await expect(trace).toContainText('丢弃旧结果')
  await click(panel, '乙交回结果')
  await click(panel, '甲交回结果')
  await click(panel, '乙交回结果')
  await expect(trace).toContainText('B 仅一份，来自乙')
  await expect(trace).toContainText('v5 · 已用 4/6')
  await expect(trace).toContainText('不重复记账')
  await click(panel, '重置样例')
  await expect(trace).toContainText('第 0 秒 · v2 · 已用 2/6')
  await click(panel, '乙领取')
  await click(panel, '保存取消')
  await click(panel, '乙交回结果')
  await expect(trace).toContainText('取消后拒收')
  await expect(trace).toContainText('已取消，无 B')
  await page.reload()
  for (const worker of ['甲', '乙', '甲', '乙']) {
    await click(panel, worker + '领取')
    await click(panel, '前进 5 秒')
  }
  await click(panel, '甲领取')
  await expect(trace).toContainText('预算用尽')
  await expect(trace).toContainText('已用 6/6')
  await page.getByRole('link', { name: /下一节 ·/ }).click()
  await expect(page).toHaveURL(/report\/\?case=1&decision=1$/)
  await expect(page.locator('.md-result')).toContainText('REFUSED')
})

test('流程触发、单工具许可和协议帧错误分别判断', async ({ page }) => {
  await page.goto(learningLinks.hosts.lesson + '#host-check')
  const panel = page.locator('#host-check')
  const trace = panel.locator('[aria-live]')
  await expect(trace).toContainText('analyzePackageJson → listComponents')
  await click(panel, '解释组件候选的含义')
  await expect(trace).toContainText('不触发盘点 Skill · 直接解释')
  await expect(trace.locator('samp')).toHaveCount(0)
  await click(panel, '只列出组件候选')
  await expect(trace).toContainText('不触发盘点 Skill · 调用成功')
  await expect(trace).toContainText('1 次 · listComponents')
  await click(panel, '未获准的仓库')
  await click(panel, '接手仓库，盘点依赖和组件')
  await expect(trace).toContainText('触发盘点 Skill · 权限拒绝')
  await expect(trace).toContainText('模拟工具调用 0 次')
  await click(panel, '只允许读清单')
  await expect(trace).toContainText('部分完成')
  await expect(trace).toContainText('1 次 · analyzePackageJson')
  await click(panel, '日志混入 stdout')
  await expect(trace).toContainText('协议流污染')
  await expect(trace).toContainText('模拟工具调用 0 次')
  await click(panel, '重置样例')
  await expect(trace).toContainText('stderr · server ready')
  await expect(trace.locator('samp')).toHaveCount(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('原样回放不执行，新运行独立编号，不借用旧证据', async ({ page }) => {
  await page.goto(learningLinks.report.lesson + '#replay-check')
  const panel = page.locator('#replay-check')
  const trace = panel.locator('[aria-live]')
  const before = await trace.innerText()
  const original = data.pages[0]
  const calls: string[] = []
  page.on('request', r => calls.push(r.url()))
  await click(panel, '从头回放原记录')
  await expect(trace).not.toContainText('证据')
  for (const row of original.results) {
    await click(panel, '回放下一步')
    await expect(trace).toContainText(row.id + ' → 证据 ' + row.ref)
    await expect(trace).not.toContainText('历史报告')
    await expect(trace).toContainText('新增模拟调用 0 次 · 新耗步骤 0')
  }
  await click(panel, '回放下一步')
  expect(await trace.innerText()).toBe(before)
  await click(panel, '模拟新执行 · 两页可读')
  const first = await trace.locator('strong').innerText()
  await expect(trace).toContainText('新模拟报告 · 4 条发现')
  await click(panel, '模拟新执行 · B 空壳')
  await expect(trace.locator('strong')).not.toHaveText(first)
  await expect(trace).toContainText('新增模拟调用 2 次 · 新耗步骤 3')
  await expect(trace).toContainText('NO_BODY')
  await expect(trace).toContainText('新模拟报告 · 2 条发现')
  await expect(trace).not.toContainText('潮汐')
  for (const row of original.results) await expect(trace).not.toContainText(row.ref)
  await click(panel, '重置样例')
  expect(await trace.innerText()).toBe(before)
  expect(calls).toEqual([])
})

test('复核和报告保持两道题，个人改绑和清空优先', async ({ page }) => {
  for (const row of [learningLinks.checkpoint, learningLinks.report, learningLinks.review, learningLinks.hosts]) {
    const q = { id: 'private', contentId: row.question, customUnit: true }
    expect(relation({ ...q, unit: '' }).effective).toBeUndefined()
    expect(relation({ ...q, unit: 'search' }).effective?.lesson.id).toBe('search')
  }
  await page.goto('/projects/?lesson=audit-claim')
  for (const item of [learningLinks.report, learningLinks.review]) {
    await expect(page.locator('a[href*="id=' + item.question + '&mode=blind"]').first()).toBeVisible()
  }
})
