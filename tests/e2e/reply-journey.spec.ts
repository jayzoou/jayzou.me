import type { Page } from '@playwright/test'
import { test, expect } from './fixtures'

test.use({ mockApi: false })

function controls(page: Page) {
  const panel = page.getByRole('complementary', { name: '拆开看看' })
  const button = (name: string) => panel.getByRole('button', { name, exact: true })
  const send = page.getByRole('button', { name: '发送', exact: true })
  const input = page.locator('#chat-input')
  const calls: string[] = []
  page.on('request', r => { if (r.url().endsWith('/api/chat')) calls.push(r.url()) })
  return { panel, button, send, input, calls }
}

test('recording is independent, a prompt respects the draft, direct lookup is distinct from generation', async ({ page }) => {
  const { panel, button, input, send, calls } = controls(page)
  await page.goto('/#explore=reply-demo')
  await expect(panel).toContainText('公开实录')
  await button('回放').click()
  await panel.getByRole('slider', { name: '回放进度' }).press('End')
  await expect(panel.locator('blockquote')).toContainText('推荐《RAG')
  await expect(page.getByRole('article', { name: '助手回复' })).toHaveCount(0)
  await button('观察').click()
  await panel.getByRole('button', { name: /换我来问/ }).click()
  await input.fill('保留的草稿')
  await panel.getByRole('button', { name: /站内直达.*闭包/ }).click()
  await expect(input).toHaveValue('保留的草稿')
  await page.getByRole('button', { name: '替换', exact: true }).click()
  await expect(input).toHaveValue('有哪些关于闭包的文章？')
  expect(calls).toEqual([])
  await send.click()
  await expect(panel).toContainText('站内直达 · 已完成')
  await button('生成').click()
  await expect(panel).toContainText('跳过了模型')
  await expect(panel.getByRole('list', { name: '本轮事件' })).not.toContainText('模型调用')
  await button('找资料').click()
  await expect(panel.getByRole('region', { name: '拆开这条回复' })).toContainText('简明 JavaScript')
  await expect(panel).not.toContainText('公开实录')
  expect(calls).toHaveLength(1)
  await button('退出探索').click()
  await page.getByRole('button', { name: '新对话' }).click()
  await expect(page.getByRole('button', { name: '拆开这条回复' })).toHaveCount(0)
})

test('each step lands on the right panorama node and returns to that part of the reply', async ({ page }) => {
  const { panel, button, calls } = controls(page)
  for (const [label, node, topic, question] of [
    ['找资料', 'retrieve', 'RAG', '图书馆'], ['生成', 'think', 'Agent', '55 条'],
    ['传输', 'frame', 'SSE', '断流'], ['呈现', 'paint', 'AI SDK', '面试教练'],
  ]) {
    await page.goto('/#explore=reply-demo')
    await button('观察').click()
    await button(label).click()
    const link = panel.getByRole('region', { name: '拆开这条回复' }).getByRole('link')
    await expect(link).toHaveAttribute('target', '_blank')
    const target = await link.getAttribute('href')
    if (!target) throw Error('Missing lesson URL')
    await page.goto(target)
    await expect(page.locator('[data-stop="' + node + '"]')).toHaveAttribute('aria-expanded', 'true')
    await page.getByRole('link', { name: '观察阿橘的真实回复' }).click()
    await expect(panel.getByRole('button', { name: /站内直达/ })).toContainText('有哪些关于 ' + topic + ' 的文章？')
    await expect(panel.getByRole('button', { name: /模型讲解/ })).toContainText(question)
    await expect(panel).not.toContainText('闭包')
    await panel.getByRole('button', { name: /看实录 · 查找 RAG 文章/ }).click()
    await expect(panel).toContainText('有哪些关于 RAG 的文章？')
    await expect(button(label)).toHaveAttribute('aria-current', 'step')
    await button('回到 ' + topic + ' 提问 →').click()
    await expect(panel.getByRole('button', { name: /模型讲解/ })).toContainText(question)
  }
  expect(calls).toEqual([])
})

test('provider fallback identifies a failed model attempt and never exposes private trace fields', async ({ page }) => {
  const { panel, button, send, input } = controls(page)
  await page.route('**/api/chat', route => route.fulfill({
    contentType: 'text/event-stream',
    body: [
      { type: 'start', messageId: 'answer' },
      { type: 'data-chatTrace', transient: true, data: { stage: 'route', mode: 'live' } },
      { type: 'data-chatTrace', transient: true, data: { stage: 'model', questions: 1, sources: 2 } },
      { type: 'data-chatTrace', transient: true, data: { stage: 'model', prompt: 'sensitive' } },
      { type: 'data-chatTrace', transient: true, data: { stage: 'fallback', reason: 'timeout' } },
      { type: 'text-start', id: 'body' },
      { type: 'text-delta', id: 'body', delta: '已切换到站内资料。' },
      { type: 'text-end', id: 'body' },
      { type: 'finish', finishReason: 'stop' },
    ].map(event => 'data: ' + JSON.stringify(event) + '\n\n').join('') + 'data: [DONE]\n\n',
  }))
  await page.goto('/#explore=reply')
  await input.fill('私密问题')
  await send.click()
  await expect(panel).toContainText('站内回退 · 已完成')
  await button('生成').click()
  await expect(panel).toContainText('首次调用 · 1 条提问 + 2 条站内来源')
  await expect(panel).toContainText('切换前记录到 1 次模型请求')
  await expect(panel).not.toContainText('sensitive')
  await expect(panel).not.toContainText('私密问题')
})
