import { expect, test, type Locator } from '@playwright/test'
import { learningLinks } from '../../shared/ai/learningLinks'
import { relation } from '../src/practice/links'
import { offline } from '../src/practice/store'

const press = (panel: Locator, name: string) => panel.getByRole('button', { name, exact: true }).click()

test('调用编号、回填、版本和授权分别核对，停止条件优先于重试', async ({ page }) => {
  await page.goto(learningLinks.loop.lesson + '#loop-check')
  const panel = page.locator('#loop-check')
  const result = panel.locator('[aria-live]')
  async function run(code: string, calls = 0) {
    await expect(result).toHaveCount(0)
    await press(panel, '核对执行顺序')
    await expect(result.locator('strong')).toHaveText(code + ' · 新增请求 ' + calls + ' 次')
  }
  await run('REUSE')
  await press(panel, '成功，漏了回填')
  await run('REPAIR')
  await press(panel, '回执编号错了')
  await run('WAIT')
  await expect(result).toContainText('c9')
  await press(panel, '成功，已回填')
  await press(panel, '读获准的 A 新版')
  await run('RUN', 1)
  await press(panel, '发邮件')
  await run('FORBIDDEN')
  await press(panel, '再读 A')
  await press(panel, '工具超时')
  await run('RETRY', 1)
  await panel.getByRole('checkbox').check()
  await run('RETRY_LIMIT')
  for (const [button, reason] of [
    ['步数用尽', 'STEPS'], ['用量越线', 'TOKENS'], ['任务超时', 'DEADLINE'], ['用户已取消', 'CANCELLED'],
  ]) {
    await press(panel, button)
    await run(reason)
    await expect(result).not.toContainText('新提议')
  }
  await press(panel, '重置样例')
  await run('REUSE')
  await page.reload()
  await expect(panel).toBeVisible()
  await expect(result).toHaveCount(0)
})

test('页级授权先于读取，跳转、空壳、拒绝和错误不登记证据', async ({ page }) => {
  const requests: string[] = []
  page.on('request', r => {
    if (new URL(r.url()).hostname.endsWith('.example') || r.method() !== 'GET') requests.push(r.url())
  })
  await page.goto(learningLinks.read.lesson + '#access-check')
  const panel = page.locator('#access-check')
  const result = panel.locator('[aria-live]')
  const status = result.locator('strong')
  await expect(status).toContainText('可引用来源 1 条')
  for (const button of ['同站另一页', '正文推荐的外站']) {
    await press(panel, button)
    await expect(status).toHaveText('DENIED · 新增请求 0 次 · 可引用来源 0 条')
    await expect(result).not.toContainText('模拟读取')
  }
  await press(panel, '获准的原页')
  for (const [button, code] of [
    ['302 跳转', 'REDIRECT_BLOCKED'], ['200 空壳', 'NO_BODY'], ['403 拒绝', 'HTTP_403'],
    ['429 限流', 'HTTP_429'], ['非 HTML', 'FORMAT'], ['正文超限', 'TOO_LARGE'],
  ]) {
    await press(panel, button)
    await expect(status).toHaveText(code + ' · 新增请求 1 次 · 可引用来源 0 条')
    await expect(panel.getByRole('group', { name: '有限重试' })).toHaveCount(0)
  }
  await press(panel, '重置样例')
  await expect(status).toContainText('OK · 新增请求 1 次 · 可引用来源 1 条')
  expect(requests).toEqual([])
})

test('单次超时后只允许重试一次，重查授权和取消，不影响课节的历史选择', async ({ page }) => {
  await page.goto(learningLinks.read.lesson + '?case=1&decision=0')
  const panel = page.locator('#access-check')
  const result = panel.locator('[aria-live]')
  await expect(page.locator('.md-result').first()).toContainText('没提到')
  for (const [button, expected, count, sources] of [
    ['再试成功', 'OK', 2, 1], ['再次超时', 'RETRY_LIMIT', 2, 0],
    ['重试前撤权', 'DENIED', 1, 0], ['重试前取消', 'CANCELLED', 1, 0],
  ] as const) {
    await press(panel, '单次超时')
    await expect(result.locator('strong')).toContainText('TIMEOUT · 新增请求 1 次')
    await press(panel, button)
    await expect(result.locator('strong')).toHaveText(expected + ' · 新增请求 ' + count + ' 次 · 可引用来源 ' + sources + ' 条')
    await expect(panel.getByRole('group', { name: '有限重试' })).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  await page.getByRole('link', { name: /下一节 ·/ }).click()
  await expect(page).toHaveURL(/resume\/\?case=1&decision=0$/)
})

test('循环、读页和宿主沿用原题，重定向个人关联或明确取消后不再推荐旧原文', async ({ page }) => {
  const questions = offline(true).questions
  for (const row of [learningLinks.loop, learningLinks.read, learningLinks.hosts]) {
    const seed = questions.find(q => q.contentId === row.question)!
    const personal = { ...seed, id: 'personal', title: '我的练习' }
    expect(relation(personal).effective?.path).toBe(row.lesson)
    expect(relation({ ...personal, customUnit: true, unit: '' }).effective).toBeUndefined()
    expect(relation({ ...personal, customUnit: true, unit: 'search' }).effective?.lesson.id).toBe('search')
  }
  await page.goto('/')
  const key = 'jay.practice.v1.agent-loop-receipt'
  const row = questions.find(q => q.contentId === learningLinks.loop.question)!
  const saved = JSON.stringify({ question: { ...row, title: '我的回执题', answer: '旧回答', reviewAt: 123,
    assistant: {}, customUnit: true, unit: '', revision: 'old', savedAnswers: [] }, attempts: [] })
  await page.evaluate(([key, saved]) => localStorage.setItem(key, saved), [key, saved])
  await page.goto('/projects/?lesson=guard-call')
  await expect(page.getByRole('link', { name: '手写 Agent · 回执配对' })).toHaveAttribute('href', /#agent-pair$/)
  await expect(page.getByRole('link', { name: '调研台 · 宿主职责' })).toHaveAttribute('href', /research-agent-or-tools\/$/)
  await page.goto('/practice/?id=agent-loop-receipt&mode=edit')
  await expect(page.locator('.answer-card h2')).toHaveText('我的回执题')
  await expect(page.getByLabel('我的答案')).toHaveValue('旧回答')
  await expect(page.locator('.answer-card a[href*="/posts/"]')).toHaveCount(0)
  expect(await page.evaluate(key => localStorage.getItem(key), key)).toBe(saved)
})
