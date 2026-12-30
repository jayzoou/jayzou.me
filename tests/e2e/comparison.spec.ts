import type { Page } from '@playwright/test'
import { expect, simulateKnowledgeUpdate, test } from './fixtures'

test.use({ mockApi: false })
const latest = (page: Page) => page.getByRole('article', { name: '助手回复' }).last()
const card = (page: Page) => latest(page).getByRole('region', { name: '比较依据' })
const question = '单工具超时和用户取消有什么区别？'
const retrieval = '阿橘和教程分别怎样检索？'
async function ask(page: Page, text: string) {
  await page.locator('#chat-input').fill(text)
  await page.getByRole('button', { name: '发送', exact: true }).click()
  await expect(latest(page)).toBeVisible()
  await expect(page.getByRole('button', { name: '发送', exact: true })).toBeVisible()
}

test('同篇两处原句分别回到对应章节，对比不会自动启动探针', async ({ page }) => {
  await page.goto('/ask/')
  await ask(page, question)
  await expect(card(page)).toContainText('已核对 2 / 2')
  await expect(latest(page).getByRole('button', { name: /带我验证.*Agent/ })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  for (const [name, anchor, proof] of [
    ['用户取消', 'agent-cancel', '循环检查外层 signal 后以 cancelled 结束'],
    ['单工具超时', 'heading-3', '任务仍有效时，模型可以根据这次错误决定下一步'],
  ]) {
    const link = card(page).getByRole('link', { name: new RegExp(name) })
    await link.locator('..').locator('summary').click()
    await expect(card(page).getByText(new RegExp(proof))).toBeVisible()
    const destination = '/posts/ai/agent-loop-guardrails-mcp/#' + anchor
    await expect(link).toHaveAttribute('href', destination)
    await latest(page).getByRole('link', { name: new RegExp('出处 .*' + name) }).click()
    await expect(page).toHaveURL(destination)
    await expect(page.locator('#' + anchor)).toBeInViewport()
    await page.goBack()
    await expect(card(page)).toBeVisible()
  }
})

test('移除只影响新一轮，重编引用，预览与撤销不请求，旧草稿保留', async ({ page }) => {
  const bodies: string[] = []
  page.on('request', r => { if (r.url().endsWith('/api/chat')) bodies.push(r.postData() ?? '') })
  await page.goto('/ask/')
  await ask(page, question)
  await page.locator('#chat-input').fill('保留我的下一问')
  const adjust = card(page).getByRole('button', { name: '移除或替换依据' })
  await adjust.click()
  await card(page).getByRole('combobox', { name: '用户取消的依据' }).selectOption('')
  await card(page).getByRole('button', { name: '取消调整' }).click()
  await expect(card(page)).toContainText('已核对 2 / 2')
  await adjust.click()
  await card(page).getByRole('combobox', { name: '用户取消的依据' }).selectOption('')
  expect(bodies).toHaveLength(1)
  await card(page).getByRole('button', { name: '确认并重新比较' }).click()
  await expect(card(page)).toContainText('已核对 1 / 2')
  await expect(latest(page)).toContainText('用户取消的依据已移除')
  await expect(latest(page)).not.toContainText('cancelled')
  await expect(latest(page).locator('a.citation')).toHaveText('【1】')
  await expect(latest(page).locator('a.citation')).toHaveAttribute('href', /#heading-3$/)
  await expect(page.getByRole('region', { name: '比较依据' }).first()).toContainText('已核对 2 / 2')
  await expect(page.locator('#chat-input')).toHaveValue('保留我的下一问')
  expect(bodies).toHaveLength(2)
  expect(JSON.parse(bodies[1]).reselect.picks).toMatchObject([null, expect.stringMatching(/^[a-f0-9]{24}$/)])
  expect(bodies[1]).not.toMatch(/cancelled|TOOL_TIMEOUT|保留我的下一问|previousSources|quote/)
})

test('发送后直接点正文编号，首次点击就能查工程记录，返回后可查教程', async ({ page }) => {
  await page.goto('/ask/')
  await ask(page, '你自己找文章，跟你教的 RAG 是同一套吗？')
  const links = latest(page).locator('a.citation')
  await links.first().click()
  await expect(page).toHaveURL('/inside/?item=bm25')
  await expect(page.locator('#part-bm25')).toContainText('倒排索引与 BM25')
  await page.goBack()
  await links.last().click()
  await expect(page).toHaveURL('/posts/ai/rag-knowledge-base/#rag-retrieve')
  await expect(page.locator('#rag-retrieve')).toBeInViewport()
})

test('阿橘与教程分开核对，可替换教程原文，刷新后遇到版本变化拒绝旧号', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 })
  await page.goto('/ask/')
  await ask(page, retrieval)
  await expect(latest(page)).toContainText('倒排索引与 BM25')
  await expect(latest(page)).toContainText('按余弦距离升序排列')
  await expect(card(page).getByRole('link').first()).toHaveAttribute('href', '/inside/?item=bm25')
  await expect(card(page).getByRole('link').last()).toHaveAttribute('href', '/posts/ai/rag-knowledge-base/#rag-retrieve')
  await card(page).getByRole('button', { name: '移除或替换依据' }).click()
  await card(page).getByRole('combobox', { name: 'RAG 教程的依据' }).selectOption({ index: 2 })
  await expect(card(page)).toContainText('数据库用这一列里的向量')
  expect(await card(page).evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  await card(page).getByRole('button', { name: '确认并重新比较' }).click()
  await expect(latest(page)).toContainText('数据库用片段的向量列')
  await expect(latest(page).locator('a.citation').last()).toHaveAttribute('href', /#rag-schema$/)
  await page.reload()
  await expect(card(page).getByRole('link').last()).toHaveAttribute('href', /#rag-schema$/)
  await simulateKnowledgeUpdate(page)
  await page.reload()
  await expect(latest(page)).toContainText('原文或知识版本已变化')
  await expect(latest(page).getByRole('link')).toHaveCount(0)
})

test('采样率逐项核对条件，纯文字只给核对结果', async ({ page }) => {
  await page.goto('/ask/')
  const text = '大促期间，普通商城页面和客服工作台的采样率都是 10% 吗？'
  await ask(page, text)
  await expect(latest(page)).toContainText('两个 10% 的结论缺少原文支持')
  await expect(card(page)).toContainText('已核对 2 / 2')
  await card(page).locator('summary').first().click()
  await expect(card(page).getByText(/以运营日历为准/)).toBeVisible()
  await ask(page, '只要文字，' + text)
  await expect(latest(page)).toContainText('固定为 10%')
  await expect(latest(page)).not.toContainText('【')
  await expect(card(page)).toHaveCount(0)
})
