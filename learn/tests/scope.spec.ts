import { expect, test } from '@playwright/test'
import { offline } from '../src/practice/store'

test('同一实作按题意分开主任务与专项，闭卷对照后才显示考查说明', async ({ page }) => {
  await page.goto('/projects/?lesson=transfer-stream')
  const scope = page.getByRole('region', { name: '实作考查范围' })
  await expect(scope.locator('[data-scope]')).toHaveCount(3)
  await expect(scope.getByText('默认闭卷 · 历史提交')).toHaveAttribute('href', /id=stream-terminal-proof&mode=blind$/)
  const timing = scope.locator('[data-scope="prefill-prefix-control"]')
  await expect(timing).toContainText('辅助实作 · 判断流终态')
  await expect(timing.locator('.scope-check a')).toHaveAttribute('href', '/courses/attention-lab/latency/#timing-check')
  await timing.getByText('闭卷练习 · 前缀复用').click()
  const card = page.locator('.answer-card')
  await expect(card.getByLabel('本次闭卷回答')).toBeVisible()
  await expect(card.locator('.practice-scope')).toHaveCount(0)
  await card.getByLabel('本次闭卷回答').fill('固定输入长度后，改变共同前缀。')
  await card.getByRole('button', { name: '对照答案', exact: true }).click()
  await expect(card.locator('.practice-scope')).toContainText('闭卷考查 · 前缀复用')
  await card.locator('.scope-check a').click()
  await expect(page.locator('#timing-check')).toBeInViewport()
  await expect(page.getByLabel('观察记录')).toBeVisible()
})

test('共享实作换题和换任务后，链接仍指向各自的独立实验', async ({ page }) => {
  await page.goto('/projects/?lesson=coach-score')
  const scope = page.locator('.task-scope')
  await expect(scope).toContainText('主实作 · 校验等级与算分')
  await scope.locator('[data-scope="react-line-identity"] .scope-check a').click()
  await expect(page.locator('#identity-check')).toBeInViewport()
  await expect(page.getByRole('group', { name: '列表身份' })).toBeVisible()
  await expect(page.locator('[data-scope="react-line-identity"]')).toContainText('辅助实作')
  await page.locator('[data-scope="react-line-identity"] a[href*="lesson=coach-score"]').click()
  await page.getByLabel('选择文档示例').selectOption('transfer-source')
  await expect(scope).not.toContainText('列表身份')
  await expect(scope.getByText('默认闭卷 · 材料适用范围')).toHaveAttribute('href', /id=rag-draft-scope&mode=blind$/)
  await expect(scope.locator('a[href$="#adapter-check"]')).toHaveCount(1)
  await expect(scope.locator('a[href$="#region-check"]')).toHaveCount(1)
  await page.getByLabel('选择文档示例').selectOption('verify')
  await expect(page.locator('.scope-note')).toContainText('未指定标准题')
  await expect(scope).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('个人改绑或明确解绑时不显示原课专项，也不重写改名、答卷、复习时间与历史', async ({ page }) => {
  const id = 'python-import-boundary'
  const row = offline(true).questions.find(r => r.id === id)!
  const key = 'jay.practice.v1.' + id
  await page.goto('/')
  for (const unit of ['python-lab/client', 'interview-lab/region', '']) {
    const data = JSON.stringify({ question: { ...row, unit, customUnit: true, title: '异步复习', answer: '已有答案',
      assistant: {}, revision: 'old', schedule: 'sprint', reviewAt: 321, savedAnswers: [{ answer: '历史答案', createdAt: 1 }] },
      attempts: [{ answer: '之前的复习', createdAt: 2, kind: 'due' }] })
    await page.evaluate(([k, value]) => localStorage.setItem(k, value), [key, data])
    await page.goto('/practice/?id=' + id + '&mode=edit')
    const card = page.locator('.answer-card')
    await expect(card.getByLabel('我的答案')).toHaveValue('已有答案')
    await expect(card.locator('a[href$="#async-check"]')).toHaveCount(unit === 'python-lab/client' ? 1 : 0)
    if (unit === 'interview-lab/region') await expect(card.locator('a[href="/courses/interview-lab/region/"]')).toBeVisible()
    if (!unit) await expect(card.locator('a[href*="/courses/"],a[href*="/projects/"],a[href*="/posts/"]')).toHaveCount(0)
    expect(await page.evaluate(k => localStorage.getItem(k), key)).toBe(data)
  }
})
