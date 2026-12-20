import { test, expect } from './fixtures'

test.use({ mockApi: false })

test('the home cat reports server totals and remembers each action after reload', async ({ page, isMobile }) => {
  await page.goto('/')
  const desk = page.locator('#activity')
  const status = desk.getByRole('status')
  const interact = async (name: string, action: 'pet' | 'feed', firstTime: boolean, reply: string) => {
    const button = desk.getByRole('button', { name })
    const pending = page.waitForResponse('**/api/desk-cat/interact')
    if (isMobile) await button.tap()
    else await button.click()
    const result = await pending
    expect(result.status()).toBe(200)
    expect(result.headers()['set-cookie']).toBeUndefined()
    const body = await result.json()
    expect(body).toEqual({ action, firstTime, count: expect.any(Number) })
    expect(body.count).toBeGreaterThan(0)
    await expect(status).toHaveText(reply.replace('N', String(body.count)))
  }
  await interact('摸摸阿橘的头', 'pet', true, '你是第 N 个摸摸我的人噢～')
  await expect(desk.locator('ul')).toBeHidden()
  await desk.locator('summary').click()
  await interact('给阿橘一条小鱼干', 'feed', true, '你是第 N 个送我小鱼干的人噢～')
  await expect(desk.locator('ul')).toBeVisible()
  await page.reload()
  await interact('摸一摸阿橘', 'pet', false, '加上你，有 N 个人摸过我啦～')
  await interact('给阿橘一条小鱼干', 'feed', false, '加上你，有 N 个人送过我小鱼干啦～')
})

test('compiled API streams the public profile and article sources through preview', async ({ page }) => {
  await page.goto('/ask/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')

  const response = page.waitForResponse(response => new URL(response.url()).pathname === '/api/chat')
  await page.locator('#chat-input').fill('介绍一下 Jay 的技术背景')
  await page.getByRole('button', { name: '发送', exact: true }).click()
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
  expect(body.messages).toEqual([
    { id: expect.any(String), role: 'user', parts: [{ type: 'text', text: '介绍一下 Jay 的技术背景' }] },
    { id: expect.any(String), role: 'user', parts: [{ type: 'text', text: '有哪些关于闭包的文章？' }] },
  ])

  const source = page.getByRole('link', { name: /^JavaScript 的底层逻辑/ }).first()
  await expect(source).toHaveAttribute('href', /\/posts\/js_core\/#heading-/)
  await expect(source).toBeInViewport()
  await expect(page.getByRole('link', { name: /^词性/ })).toHaveCount(0)
  await expect(page.locator('.ai-article-list .source-card > a:first-child:visible')).toHaveCount(1)
  await page.locator('.source-more > summary').click()
  const previous = page.locator('.ai-article-list').last().locator('.source-card > a:first-child').nth(1)
  await expect(previous).toHaveAttribute('href', /\/posts\//)
  const secondHref = await previous.getAttribute('href')
  const secondCard = previous.locator('..')
  const section = await secondCard.locator('p').innerText()
  const excerpt = (await secondCard.locator('blockquote').textContent())?.trim() ?? ''
  expect(excerpt.length).toBeGreaterThan(0)
  await expect(page.getByRole('button', { name: '停止生成' })).toHaveCount(0)
  await page.getByLabel('向 Jay 的助手提问').fill('第二篇讲了什么？')
  await page.getByRole('button', { name: '发送' }).click()
  await expect(page.locator('.ai-article-list')).toHaveCount(2)
  await expect(page.locator('.ai-article-list').last().getByRole('link')).toHaveAttribute('href', secondHref ?? '')
  const followUp = page.getByRole('article', { name: '助手回复' }).last()
  await expect(followUp.getByRole('paragraph').first()).toContainText(section)
  await expect(followUp.locator('blockquote').first()).toContainText(excerpt.split(/[。！？]/)[0].slice(0, 60))
  await source.click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('JavaScript 的底层逻辑')
  await page.getByRole('button', { name: 'AI 导读', exact: true }).click()
  const insight = page.getByRole('complementary', { name: '文章 AI 导读' })
  await expect(insight.locator('ol > li')).toHaveCount(3)
  await insight.getByText('查看章节脑图').click()
  await expect(page.getByLabel('文章章节脑图').locator('svg')).toBeVisible()
})

test('the compiled API links public projects and the public contact profile', async ({ page }) => {
  await page.goto('/ask/')
  const input = page.getByLabel('向 Jay 的助手提问')
  await input.fill('你有哪些项目？')
  await page.getByRole('button', { name: '发送', exact: true }).click()
  await expect(page.getByRole('link', { name: '项目页', exact: true })).toHaveAttribute('href', '/projects/')
  await page.getByRole('button', { name: '新对话', exact: true }).click()
  await input.fill('如何联系 Jay？')
  await page.getByRole('button', { name: '发送', exact: true }).click()
  await expect(page.getByRole('region', { name: '公开简介' }).getByRole('link', { name: /GitHub/ })).toHaveAttribute('href', 'https://github.com/jayzoou')
  await expect(page.getByLabel('留言', { exact: true })).toHaveCount(0)
})
