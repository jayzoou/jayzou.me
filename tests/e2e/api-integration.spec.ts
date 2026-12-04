import { test, expect } from './fixtures'

test.use({ mockApi: false })

test('compiled API streams the public profile and article sources through preview', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')

  const response = page.waitForResponse(response => new URL(response.url()).pathname === '/api/chat')
  await page.getByRole('button', { name: '介绍一下你的技术背景' }).click()
  const stream = await response
  expect(stream.headers()['content-type']).toContain('text/event-stream')
  expect(stream.headers()['x-request-id']).toBeTruthy()
  await expect(page.getByRole('region', { name: '公开简介' })).toContainText('Jay Zou')
  await expect(page.getByRole('button', { name: '停止生成' })).toHaveCount(0)

  await page.reload()
  await expect(page.getByRole('region', { name: '公开简介' })).toBeVisible()
  const nextRequest = page.waitForRequest(request => new URL(request.url()).pathname === '/api/chat')
  await page.getByLabel('向 Jay 的助手提问').fill('有哪些关于闭包的文章？')
  await page.getByRole('button', { name: '发送' }).click()
  const body = (await nextRequest).postDataJSON()
  expect(body.messages).toHaveLength(3)
  expect(body.messages[1]).toMatchObject({ role: 'assistant', parts: [{ type: 'text' }] })
  expect(body.messages[1].parts).toHaveLength(1)
  expect(body.messages[1]).not.toHaveProperty('metadata')

  const source = page.getByRole('link', { name: /^闭包/ }).first()
  await expect(source).toHaveAttribute('href', /\/posts\/js_core\/closure\/#heading-/)
  await source.click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('JavaScript 闭包')
  await page.getByRole('button', { name: 'AI 导读', exact: true }).click()
  const insight = page.getByRole('complementary', { name: '文章 AI 导读' })
  await expect(insight.locator('ol > li')).toHaveCount(3)
  await insight.getByText('查看章节脑图').click()
  await expect(page.getByLabel('文章章节脑图').locator('svg')).toBeVisible()
})
