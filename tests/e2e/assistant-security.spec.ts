import { test, expect } from './fixtures'

test('untrusted assistant links, remote images and markup stay inert', async ({ page }) => {
  const remote: string[] = []
  page.on('request', request => { if (request.url().includes('untrusted.invalid')) remote.push(request.url()) })
  await page.route('**/api/chat', async route => {
    expect(route.request().headers()['idempotency-key']).toMatch(/^[\w-]{8,128}$/)
    const events = [
      { type: 'start', messageId: 'guard' },
      { type: 'text-start', id: 'content' },
      { type: 'text-delta', id: 'content', delta: [
        '[阅读](/posts/) [外链](https://untrusted.invalid/) [协议相对](//untrusted.invalid/)',
        '[未发布](/posts/fake/) ![像素](https://untrusted.invalid/pixel)',
        '<img src="https://untrusted.invalid/pixel2"> [脚本](javascript:alert(1))',
      ].join('\n\n') },
      { type: 'text-end', id: 'content' }, { type: 'finish' },
    ]
    await route.fulfill({ headers: { 'x-vercel-ai-ui-message-stream': 'v1' }, contentType: 'text/event-stream',
      body: events.map(event => 'data: ' + JSON.stringify(event) + '\n\n').join('') + 'data: [DONE]\n\n' })
  })
  await page.goto('/')
  await page.getByRole('button', { name: '介绍一下 Jay 的技术背景' }).click()
  await page.getByRole('button', { name: '发送', exact: true }).click()
  const markdown = page.locator('.chat-markdown')
  await expect(markdown).toContainText('外链')
  await expect(markdown.getByRole('link')).toHaveCount(1)
  await expect(markdown.getByRole('link')).toHaveAttribute('href', '/posts/')
  await expect(markdown.locator('img, iframe, script')).toHaveCount(0)
  expect(remote).toEqual([])
})

test('article fallback links to real headings without suggesting AI authored a summary', async ({ page }) => {
  await page.route('**/api/articles/insights', async route => {
    const events = [
      { type: 'start', messageId: 'local' },
      { type: 'data-reading', data: [{ title: '闭包', path: '/posts/js_core/closure/', anchor: 'heading-0', description: '闭包', excerpt: '原文' }] },
      { type: 'finish' },
    ]
    await route.fulfill({ headers: { 'x-vercel-ai-ui-message-stream': 'v1' }, contentType: 'text/event-stream',
      body: events.map(event => 'data: ' + JSON.stringify(event) + '\n\n').join('') + 'data: [DONE]\n\n' })
  })
  await page.goto('/posts/js_core/closure/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  await page.getByRole('button', { name: 'AI 导读', exact: true }).click()
  const panel = page.getByRole('complementary', { name: '文章 AI 导读' })
  await expect(panel).toContainText('原文章节')
  await expect(panel.getByRole('link')).toHaveAttribute('href', /#heading-0$/)
  await expect(panel.getByRole('button', { name: '重试导读' })).toHaveCount(0)
})

test('citations require this reply’s current chapter and supporting text', async ({ page }) => {
  const { version } = await (await page.request.get('/reading-index.json')).json()
  const ref = { path: '/posts/js_core/closure/', anchor: 'heading-12', version }
  const stale = { path: '/posts/js_core/promise/', anchor: 'heading-16', version: 'old' }
  const references = [ref, stale]
  await page.route('**/api/chat', async route => {
    const events = [
      { type: 'start', messageId: 'citations', messageMetadata: { contractVersion: '1', references } },
      { type: 'tool-input-available', toolCallId: 'sources', toolName: 'recommendArticles', input: { query: '' } },
      { type: 'tool-output-available', toolCallId: 'sources', output: {
        articles: references.map(r => ({ ...r, title: '原文', description: '', excerpt: '相关数据就可以被垃圾回收。' })),
      } },
      { type: 'text-start', id: 'content' },
      { type: 'text-delta', id: 'content', delta: [
        '相关数据可以被垃圾回收。【1】', '火星的天气。【1】', '垃圾回收。【2】', '相关数据。【9】',
        '[虚构出处](/posts/js_core/closure/#heading-3)',
      ].join('\n\n') },
      { type: 'text-end', id: 'content' }, { type: 'finish' },
    ]
    await route.fulfill({ headers: { 'x-vercel-ai-ui-message-stream': 'v1' }, contentType: 'text/event-stream',
      body: events.map(e => 'data: ' + JSON.stringify(e) + '\n\n').join('') + 'data: [DONE]\n\n' })
  })
  await page.goto('/')
  await page.locator('#chat-input').fill('关掉文章后呢？')
  await page.getByRole('button', { name: '发送', exact: true }).click()
  const markdown = page.locator('.chat-markdown')
  await expect(markdown.getByRole('link')).toHaveCount(1)
  await expect(markdown.getByRole('link')).toHaveAttribute('href', ref.path + '#' + ref.anchor)
  await expect(markdown).not.toContainText(/【[29]】|天气。【1】/)
  await expect(page.getByText('文章版本已更新，请重新查找。')).toBeAttached()
})
