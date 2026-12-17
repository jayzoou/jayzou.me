import { test, expect } from './fixtures'

async function home(page: import('@playwright/test').Page) {
  await page.goto('/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  await expect(page.getByRole('button', { name: '介绍一下 Jay 的技术背景' })).toBeEnabled()
}

test('resume cards restore without replaying tools, and new chat finds article sources', async ({ page }, testInfo) => {
  let requests = 0
  page.on('request', request => { if (request.url().includes('/api/chat')) requests++ })
  await home(page)
  await page.getByRole('button', { name: '介绍一下 Jay 的技术背景' }).click()
  await page.getByRole('button', { name: '发送', exact: true }).click()
  await expect(page.getByRole('region', { name: '公开简介' })).toBeVisible()
  await expect(page.getByRole('button', { name: '停止生成' })).toHaveCount(0)
  const original = requests
  await page.reload()
  await expect(page.getByRole('region', { name: '公开简介' })).toBeVisible()
  expect(requests).toBe(original)
  await page.getByRole('button', { name: '新对话', exact: true }).click()
  await page.getByLabel('向 Jay 的助手提问').fill('有哪些关于闭包的文章？')
  await page.getByRole('button', { name: '发送' }).click()
  const source = page.getByRole('link', { name: /^闭包/ }).first()
  await expect(source).toBeVisible()
  await expect(source).toHaveAttribute('href', /\/posts\/js_core\/closure\/#heading-/)
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
  const screenshot = testInfo.outputPath('chat.png')
  await page.screenshot({ path: screenshot, fullPage: true })
  await testInfo.attach('chat-preview', { path: screenshot, contentType: 'image/png' })
  await page.evaluate(() => { document.documentElement.dataset.spaProbe = 'true' })
  const beforeNavigation = requests
  await source.click()
  await expect(page).toHaveURL(/\/posts\/js_core\/closure\/#heading-/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('JavaScript 闭包')
  await expect(page.locator('html')).toHaveAttribute('data-spa-probe', 'true')
  await page.goBack()
  await expect(page.getByRole('link', { name: /^闭包/ }).first()).toBeVisible()
  expect(requests).toBe(beforeNavigation)
})

test('public profile link replaces the form and private chats leave no draft or messages', async ({ page }) => {
  await home(page)
  await expect(page.locator('.chat-links a[href="https://github.com/jayzoou"]')).toBeVisible()
  await expect(page.getByRole('button', { name: '如何联系你？' })).toHaveCount(0)
  const input = page.locator('#chat-input')
  await input.fill('原有草稿')
  await page.getByLabel('不保存对话').check()
  await input.fill('介绍一下 Jay 的技术背景')
  await page.getByRole('button', { name: '发送', exact: true }).click()
  await expect(page.getByRole('region', { name: '公开简介' })).toBeVisible()
  await input.fill('仅本次可见')
  await page.reload()
  await expect(page.getByLabel('不保存对话')).toBeChecked()
  await expect(input).toHaveValue('')
  await expect(page.getByRole('region', { name: '公开简介' })).toHaveCount(0)
  await page.getByLabel('不保存对话').uncheck()
  await input.fill('恢复保存')
  await page.reload()
  await expect(input).toHaveValue('恢复保存')
})

test('artifact opens editable code on demand and restores keyboard focus', async ({ page }) => {
  const resources: string[] = []
  page.on('request', request => resources.push(request.url()))
  await home(page)
  await page.getByRole('button', { name: '打开防抖 Demo' }).click()
  await page.getByRole('button', { name: '发送', exact: true }).click()
  const open = page.getByRole('button', { name: '打开 Demo', exact: true })
  await open.click()
  await expect(page.getByRole('dialog', { name: '防抖搜索组件' })).toBeVisible()
  await expect(page.getByLabel('React 源码')).toHaveValue(/export default/)
  await page.getByLabel('React 源码').fill('export default function App() { return <h1>Hello</h1> }')
  expect(resources.filter(url => /SandboxRuntime|sandpack|codesandbox/.test(url))).toEqual([])
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(open).toBeFocused()
  await open.click()
  await expect(page.getByLabel('React 源码')).toHaveValue(/Hello/)
  await page.reload()
  await open.click()
  await expect(page.getByLabel('React 源码')).toHaveValue(/Hello/)
  await page.getByRole('button', { name: '恢复示例' }).click()
  await expect(page.getByLabel('React 源码')).not.toHaveValue(/Hello/)
  let release: () => void = () => {}
  const pending = new Promise<void>(resolve => { release = resolve })
  await page.route(/\/assets\/SandboxRuntime-[\w-]+\.js$/, async route => {
    await pending
    await route.continue()
  }, { times: 1 })
  try {
    await page.getByRole('button', { name: '运行预览' }).click()
    await expect(page.getByText('正在启动预览…')).toBeVisible()
    await page.getByRole('button', { name: '返回源码' }).click()
    await expect(page.getByLabel('React 源码')).toBeVisible()
  } finally { release() }
})

test('refresh restores a draft and a question interrupted before the first chunk', async ({ page }) => {
  await home(page)
  const input = page.getByLabel('向 Jay 的助手提问')
  await input.fill('刷新之前正在编辑')
  await page.reload()
  await expect(input).toHaveValue('刷新之前正在编辑')

  let release: () => void = () => {}
  const pending = new Promise<void>(resolve => { release = resolve })
  await page.route('**/api/chat', async route => {
    await pending
    await route.abort().catch(() => {})
  }, { times: 1 })
  const sent = page.waitForRequest(request => new URL(request.url()).pathname === '/api/chat')
  await page.getByRole('button', { name: '发送', exact: true }).click()
  await sent
  await expect(page.getByRole('button', { name: '停止生成' })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  try { await page.reload() } finally { release() }
  await expect(page.getByRole('article', { name: '你的消息' })).toHaveText('你刷新之前正在编辑')
  await expect(page.getByRole('alert')).toContainText('回复中断')
  await expect(page.getByRole('button', { name: '重试回复' })).toBeEnabled()
})

test('a long legacy conversation keeps its most recent complete turns after refresh', async ({ page }) => {
  const storedKey = 'jay-ai-chat-v1'
  await page.addInitScript(key => {
    if (sessionStorage.getItem(key)) return
    const messages = Array.from({ length: 18 }, (_, index) => [
      { id: `question-${index}`, role: 'user', parts: [{ type: 'text', text: `旧对话问题 ${index + 1}` }] },
      { id: `reply-${index}`, role: 'assistant', parts: [{ type: 'text', text: `旧对话回复 ${index + 1} ${'内容'.repeat(6500)}` }] },
    ]).flat()
    sessionStorage.setItem(key, JSON.stringify({ version: 1, messages }))
  }, storedKey)
  await page.goto('/')
  await expect(page.getByRole('article', { name: '你的消息' }).last()).toContainText('旧对话问题 18')
  await expect.poll(() => page.evaluate(key => sessionStorage.getItem(key)?.length ?? 0, storedKey)).toBeLessThanOrEqual(200_000)
  await page.reload()
  await expect(page.getByRole('article', { name: '你的消息' }).last()).toContainText('旧对话问题 18')
  await expect(page.getByRole('article', { name: '助手回复' }).last()).toContainText('旧对话回复 18')
  await expect(page.getByText('旧对话问题 1', { exact: true })).toHaveCount(0)
})

test.describe('rate-limited chat', () => {
  test.use({ expectedChatStatus: 429 })

  test('an incomplete stream preserves its text across a failed retry', async ({ page }) => {
    let call = 0
    const partial = [
      { type: 'start', messageId: 'partial-chat-result' },
      { type: 'text-start', id: 'partial-text' },
      { type: 'text-delta', id: 'partial-text', delta: '这里是已收到的一半。' },
      { type: 'tool-input-start', toolCallId: 'partial-tool', toolName: 'recommendArticles' },
    ]
    await page.route('**/api/chat', route => {
      call++
      if (call === 1) return route.fulfill({
        headers: { 'x-vercel-ai-ui-message-stream': 'v1' }, contentType: 'text/event-stream',
        body: partial.map(event => `data: ${JSON.stringify(event)}\n\n`).join(''),
      })
      if (call === 2) return route.fulfill({ status: 429, headers: { 'Retry-After': '2' }, contentType: 'application/json', body: '{}' })
      return route.fallback()
    })
    await home(page)
    await page.getByRole('button', { name: '有哪些关于闭包的文章？', exact: true }).click()
    await page.getByRole('button', { name: '发送', exact: true }).click()
    await expect(page.getByRole('alert')).toContainText('回复中断')
    await expect(page.getByText('这里是已收到的一半。', { exact: true })).toBeVisible()
    await expect(page.getByText('正在准备内容…', { exact: true })).toHaveCount(0)
    const retry = page.getByRole('button', { name: '重试回复' })
    await retry.click()
    await expect(page.getByRole('alert')).toContainText('请求过多')
    await expect(retry).toBeDisabled()
    await expect(page.getByText('这里是已收到的一半。', { exact: true })).toBeVisible()
    await expect(retry).toBeEnabled()
    await retry.click()
    await expect(page.getByRole('link', { name: /^闭包/ }).first()).toBeVisible()
    await expect(page.getByText('这里是已收到的一半。', { exact: true })).toHaveCount(0)
    await expect(page.getByRole('article', { name: '你的消息' })).toHaveCount(1)
  })
})

test('article insight renders three points and a scoped diagram', async ({ page, isMobile }) => {
  let requests = 0
  page.on('request', request => { if (new URL(request.url()).pathname === '/api/articles/insights') requests++ })
  await page.goto('/posts/js_core/closure/')
  const open = page.getByRole('button', { name: 'AI 导读', exact: true })
  if (isMobile) {
    await page.locator('main pre.shiki').first().scrollIntoViewIfNeeded()
    await expect(open).toBeInViewport()
  }
  await open.click()
  const insight = page.getByRole('complementary', { name: '文章 AI 导读' })
  await expect(insight.locator('ol > li')).toHaveCount(3)
  await expect(insight.getByRole('button', { name: '停止导读' })).toHaveCount(0)
  await expect(insight.locator('ol')).toBeInViewport()
  await expect(insight.getByRole('navigation', { name: '原文章节' }).getByRole('link').first()).toBeVisible()
  await expect(page.getByLabel('文章章节脑图')).toHaveCount(0)
  await insight.getByText('查看章节脑图').click()
  await expect(page.getByLabel('文章章节脑图').locator('svg')).toBeVisible()
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
  await page.getByRole('button', { name: '收起导读' }).click()
  await expect(insight.locator('ol')).toHaveCount(0)
  await open.click()
  await expect(insight.locator('ol > li')).toHaveCount(3)
  expect(requests).toBe(1)
})

test('undoing a new chat restores the draft and completed reply', async ({ page, isMobile }) => {
  let requests = 0
  page.on('request', request => { if (new URL(request.url()).pathname === '/api/chat') requests++ })
  await home(page)
  const input = page.getByLabel('向 Jay 的助手提问')
  await page.getByRole('button', { name: '介绍一下 Jay 的技术背景' }).click()
  await page.getByRole('button', { name: '发送', exact: true }).click()
  if (isMobile) await expect(input).not.toBeFocused()
  await expect(page.getByRole('region', { name: '公开简介' })).toBeVisible()
  await expect(page.getByRole('button', { name: '停止生成' })).toHaveCount(0)
  await input.fill('这是原来还没发送的草稿')
  await page.getByRole('button', { name: '新对话', exact: true }).click()
  await expect(input).toHaveValue('')
  await page.getByRole('button', { name: '撤销', exact: true }).click()
  await expect(input).toHaveValue('这是原来还没发送的草稿')
  await expect(page.getByRole('region', { name: '公开简介' })).toBeVisible()
  expect(requests).toBe(1)
})

test('stop discards a late response and the next conversation remains clean', async ({ page }) => {
  let release: () => void = () => {}
  const gate = new Promise<void>(resolve => { release = resolve })
  await page.route('**/api/chat', async route => {
    await gate
    await route.fulfill({ contentType: 'text/event-stream', body: 'data: {"type":"start","messageId":"late"}\n\ndata: {"type":"text-start","id":"t"}\n\ndata: {"type":"text-delta","id":"t","delta":"迟到的回复"}\n\ndata: {"type":"text-end","id":"t"}\n\ndata: {"type":"finish"}\n\ndata: [DONE]\n\n' }).catch(() => {})
  }, { times: 1 })
  await home(page)
  await page.getByLabel('向 Jay 的助手提问').fill('请介绍你的经历')
  await page.getByRole('button', { name: '发送' }).click()
  await page.getByRole('button', { name: '停止生成' }).click()
  release()
  await page.getByRole('button', { name: '新对话', exact: true }).click()
  await page.getByRole('button', { name: '有哪些关于闭包的文章？' }).click()
  await page.getByRole('button', { name: '发送', exact: true }).click()
  await expect(page.getByRole('link', { name: /^闭包/ }).first()).toBeVisible()
  await expect(page.getByText('迟到的回复')).toHaveCount(0)
})

test('composer grows for multiline input, sends with Enter and resets focus', async ({ page }, testInfo) => {
  await home(page)
  const input = page.getByLabel('向 Jay 的助手提问')
  await expect(page.getByRole('button', { name: '发送', exact: true })).toBeDisabled()
  const initialHeight = await input.evaluate(element => element.getBoundingClientRect().height)
  await input.fill('介绍一下 Jay 的技术背景')
  for (let line = 0; line < 8; line++) await input.press('Shift+Enter')
  await expect.poll(() => input.evaluate(element => element.getBoundingClientRect().height)).toBeGreaterThan(initialHeight)
  const welcome = await page.getByRole('heading', { name: 'Jay Zou', level: 1 }).boundingBox()
  const composer = await input.boundingBox()
  expect(welcome).not.toBeNull()
  expect(composer).not.toBeNull()
  expect(welcome!.y + welcome!.height).toBeLessThan(composer!.y)
  await page.screenshot({ path: testInfo.outputPath('home-composer.png'), fullPage: true })
  await input.press('Enter')
  if (testInfo.project.use.isMobile) {
    await expect(input).toHaveValue('介绍一下 Jay 的技术背景' + '\n'.repeat(9))
    await page.getByRole('button', { name: '发送', exact: true }).click()
  }
  await expect(page.getByRole('article', { name: '你的消息' })).toHaveText('你介绍一下 Jay 的技术背景')
  await expect(page.getByRole('region', { name: '公开简介' })).toBeVisible()
  await expect(input).toHaveValue('')
  await page.getByRole('button', { name: '新对话', exact: true }).click()
  await expect(page.getByRole('button', { name: '介绍一下 Jay 的技术背景' })).toBeVisible()
  await expect(input).toBeFocused()
  await expect(input).toHaveValue('')
  await page.screenshot({ path: testInfo.outputPath('home-empty.png'), fullPage: true })
})

test('long replies scroll independently and allow returning to the latest message', async ({ page }) => {
  await page.route('**/api/chat', async route => {
    const events = [
      { type: 'start', messageId: 'long-answer' },
      { type: 'text-start', id: 'long-text' },
      { type: 'text-delta', id: 'long-text', delta: Array.from({ length: 50 }, (_, index) => `第 ${index + 1} 段：这是一段可以滚动阅读的技术笔记。`).join('\n\n') },
      { type: 'text-end', id: 'long-text' },
      { type: 'finish' },
    ]
    await route.fulfill({ headers: { 'x-vercel-ai-ui-message-stream': 'v1' }, contentType: 'text/event-stream', body: events.map(event => `data: ${JSON.stringify(event)}\n\n`).join('') + 'data: [DONE]\n\n' })
  })
  await home(page)
  await page.getByLabel('向 Jay 的助手提问').fill('阅读长笔记')
  await page.getByRole('button', { name: '发送', exact: true }).click()
  await expect(page.getByRole('button', { name: '复制回复', exact: true })).toBeVisible()
  const log = page.getByRole('log', { name: '对话记录' })
  await log.evaluate(element => { element.scrollTop = 0 })
  const latest = page.getByRole('button', { name: '回到最新消息' })
  await expect(latest).toBeVisible()
  const send = await page.getByRole('button', { name: '发送', exact: true }).boundingBox()
  expect(send).not.toBeNull()
  expect(send!.y + send!.height).toBeLessThanOrEqual(page.viewportSize()!.height)
  await latest.click()
  await expect(latest).toBeHidden()
  await expect.poll(() => log.evaluate(element => element.scrollHeight - element.scrollTop - element.clientHeight)).toBeLessThan(2)
})
