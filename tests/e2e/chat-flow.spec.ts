import { test, expect, inspectChat } from './fixtures'
import type { Page } from '@playwright/test'

test.use({ mockApi: false })
async function home(page: Page) {
  await page.goto('/ask/')
  await expect(page.locator('#chat-input')).toBeEnabled()
  return page.getByRole('complementary', { name: '拆开看看' })
}

test('the inspector follows the actual chat stream and replays without new requests', async ({ page }) => {
  const panel = await home(page)
  const sent: string[] = []
  page.on('request', r => { if (r.url().endsWith('/api/chat')) sent.push(r.postData() ?? '') })
  const response = page.waitForResponse(r => r.url().endsWith('/api/chat'))
  await page.getByLabel('向 Jay 的助手提问').fill('讲讲闭包，推荐相关文章')
  await page.getByRole('button', { name: '发送', exact: true }).click()
  await inspectChat(page)
  const timeline = panel.getByRole('list', { name: '本轮事件' })
  await expect(timeline).toContainText('最终渲染')
  await expect(timeline).toContainText('知识库检索')
  await expect(timeline).toContainText('进入模型回答流程')
  await expect(timeline).toContainText('模型请求 · 第 1 次')
  await expect(timeline).not.toContainText('讲讲闭包，推荐相关文章')
  await expect(timeline).toContainText('收到结束事件')
  const text = await (await response).text()
  const count = text.match(/"type":"text-delta"/g)?.length
  expect(count).toBeGreaterThan(0)
  await expect(panel.getByRole('region', { name: '流式统计' }).getByText(count + ' 段', { exact: true })).toBeVisible()
  await panel.getByRole('button', { name: '回放', exact: true }).click()
  await expect(timeline).not.toContainText('最终渲染')
  await panel.getByRole('slider', { name: '回放进度' }).press('End')
  await expect(timeline).toContainText('最终渲染')
  await panel.getByRole('button', { name: '实验', exact: true }).click()
  await panel.getByRole('button', { name: '意外断流' }).click()
  await panel.getByRole('button', { name: '整段' }).click()
  await panel.getByRole('button', { name: '播放模拟' }).click()
  await expect(panel.getByRole('status')).toContainText('缺少 finish')
  await panel.getByRole('button', { name: '源码' }).click()
  await expect(panel.locator('pre')).toContainText('function createChatTrace')
  expect(sent).toHaveLength(1)
  expect(await page.evaluate(() => sessionStorage.getItem('jay-ai-chat-v1'))).not.toContain('data-chatTrace')
  await panel.getByRole('button', { name: '退出探索' }).click()
  await page.getByRole('button', { name: '新对话' }).click()
  await inspectChat(page)
  await expect(panel.getByText('从一句提问开始')).toBeVisible()
})

test('closing observation leaves the request active, stop and retry are distinct attempts', async ({ page }) => {
  const panel = await home(page)
  let release = () => {}
  const block = new Promise<void>(resolve => { release = resolve })
  await page.route('**/api/chat', async route => {
    await block
    await route.abort().catch(() => {})
  }, { times: 1 })
  try {
    await page.locator('#chat-input').fill('介绍一下 Jay 的技术背景')
    await page.getByRole('button', { name: '发送', exact: true }).click()
    await inspectChat(page)
    await expect(panel.getByText('组装请求')).toBeVisible()
    await panel.getByRole('button', { name: '退出探索' }).click()
    await page.getByRole('button', { name: '停止生成' }).click()
    await inspectChat(page)
    await expect(panel.getByRole('list', { name: '本轮事件' })).toContainText('已停止')
    release()
    await panel.getByRole('button', { name: '退出探索' }).click()
    await page.getByRole('button', { name: '重试回复' }).click()
    await inspectChat(page)
    await expect(panel.getByText('重试提问')).toBeVisible()
    await expect(panel.getByText('最终渲染')).toBeVisible()
    await expect(panel.getByText('本页第 2 次请求')).toBeVisible()
  } finally { release() }
})

test('an observer opened before submission leaves the real composer accessible and distinguishes a broken stream', async ({ page }) => {
  const panel = await home(page)
  await inspectChat(page)
  await panel.getByRole('button', { name: /去提问框/ }).click()
  const input = page.getByRole('textbox', { name: '向 Jay 的助手提问' })
  await expect(input).toBeFocused()
  await input.click({ timeout: 4000 })
  await page.route('**/api/chat', route => route.fulfill({
    contentType: 'text/event-stream',
    body: [
      { type: 'start', messageId: 'trace-demo' },
      { type: 'data-chatTrace', transient: true, data: { stage: 'route', mode: 'live' } },
      { type: 'data-chatTrace', transient: true, data: { stage: 'search', duration: 5, method: 'search', paths: [] } },
      { type: 'data-chatTrace', transient: true, data: { stage: 'model' } },
      { type: 'text-start', id: 'text' },
      { type: 'text-delta', id: 'text', delta: '测试片段' },
    ].map(item => 'data: ' + JSON.stringify(item) + '\n\n').join(''),
  }))
  await input.fill('发送一条测试消息')
  await page.getByRole('button', { name: '发送', exact: true }).click()
  const list = panel.getByRole('list', { name: '本轮事件' })
  await expect(list).toContainText('模型请求 · 第 1 次')
  await expect(list).toContainText('回复中断')
  await expect(list).not.toContainText('最终渲染')
  await panel.getByRole('button', { name: /模型.*1 次/ }).click()
  await expect(list.getByRole('listitem').filter({ hasText: '模型请求 · 第 1 次' })).toBeFocused()
})

test('expand real retrieval and tool events, tighten selection and simulate tool limits without another request', async ({ page }) => {
  const panel = await home(page)
  let requests = 0
  page.on('request', r => { if (r.url().endsWith('/api/chat')) requests++ })
  await page.getByLabel('向 Jay 的助手提问').fill('讲讲闭包，推荐相关文章')
  await page.getByRole('button', { name: '发送', exact: true }).click()
  await inspectChat(page)
  const list = panel.getByRole('list', { name: '本轮事件' })
  await expect(list).toContainText('最终渲染')
  await expect(list).toContainText('工具 #1 · 文章推荐 · 结果校验通过')
  await expect(list).toContainText('模型调用')
  await list.getByText('拆解 RAG 检索').click()
  const ranking = list.getByRole('region', { name: 'RAG 检索实验' })
  await expect(ranking).toContainText('简明 JavaScript')
  await expect(ranking).toContainText('会 Vue，怎么写 React')
  await expect(ranking.getByRole('slider')).toHaveCount(0)
  await ranking.getByRole('button', { name: '确认仅在本页试算' }).click()
  await expect(ranking).toContainText('原版 3 篇 → 试算 3 篇')
  await ranking.getByRole('slider', { name: /保留上限/ }).press('Home')
  await expect(ranking).toContainText('试算 1 篇')
  await ranking.getByRole('slider', { name: /追加最低分/ }).press('End')
  await expect(ranking).toContainText('试算 0 篇')
  await ranking.getByRole('button', { name: '恢复原版' }).click()
  await expect(ranking).toContainText('原版 3 篇 → 试算 3 篇')
  await panel.getByRole('button', { name: /工具.*1 次/ }).click()
  await list.getByText('推演 Agent 工具调用').click()
  const lab = list.getByRole('region', { name: 'Agent 工具实验' })
  await lab.getByRole('button', { name: '参数错误' }).click()
  await lab.getByRole('button', { name: /下一步/ }).click()
  await expect(lab).toContainText('无法执行工具')
  await lab.getByRole('slider').press('End')
  await expect(lab).toContainText('最后一步禁用工具')
  await panel.getByRole('button', { name: '回放', exact: true }).click()
  await panel.getByRole('slider', { name: '回放进度' }).press('End')
  await expect(list).toContainText('结果校验通过')
  await expect(list).not.toContainText('无法执行工具')
  expect(requests).toBe(1)
})

test('parallel tool IDs are paired on failure without displaying raw input or errors', async ({ page }) => {
  const panel = await home(page)
  await page.route('**/api/chat', route => route.fulfill({
    contentType: 'text/event-stream',
    body: [
      { type: 'start', messageId: 'example' },
      { type: 'data-chatTrace', transient: true, data: { stage: 'route', mode: 'live' } },
      { type: 'data-chatTrace', transient: true, data: { stage: 'model' } },
      { type: 'start-step' },
      { type: 'tool-input-available', toolName: 'recommendArticles', toolCallId: 'private-a', input: { query: 'private-query' } },
      { type: 'tool-input-available', toolName: 'showResumeSection', toolCallId: 'private-b', input: { section: 'skills' } },
      { type: 'tool-output-error', toolCallId: 'private-b', errorText: 'private-error' },
      { type: 'tool-output-available', toolCallId: 'private-a', output: { articles: [] } },
      { type: 'finish-step' },
      { type: 'data-chatTrace', transient: true, data: { stage: 'model' } },
      { type: 'start-step' },
      { type: 'text-start', id: 'final' },
      { type: 'text-delta', id: 'final', delta: '完成' },
      { type: 'text-end', id: 'final' },
      { type: 'finish-step' }, { type: 'finish', finishReason: 'stop' },
    ].map(item => 'data: ' + JSON.stringify(item) + '\n\n').join('') + 'data: [DONE]\n\n',
  }))
  await page.getByLabel('向 Jay 的助手提问').fill('讲讲闭包，推荐相关文章')
  await page.getByRole('button', { name: '发送', exact: true }).click()
  await inspectChat(page)
  const list = panel.getByRole('list', { name: '本轮事件' })
  await expect(list).toContainText('工具 #2 · 公开简历 · 工具执行失败')
  await expect(list).toContainText('工具 #1 · 文章推荐 · 结果校验通过')
  await expect(list).toContainText('已收到 1 个工具结果，继续生成')
  await expect(list).not.toContainText('private-')
})

test('a real assistant reply opens its own trace, reads the wire size and rewinds without another request', async ({ page }) => {
  const panel = await home(page)
  const input = page.locator('#chat-input')
  const button = (name: string) => panel.getByRole('button', { name, exact: true })
  const send = page.getByRole('button', { name: '发送', exact: true })
  const calls: string[] = []
  page.on('request', r => { if (r.url().endsWith('/api/chat')) calls.push(r.url()) })
  await input.fill('讲讲闭包，推荐相关文章')
  const response = page.waitForResponse(r => r.url().endsWith('/api/chat'))
  await send.click()
  await page.getByRole('button', { name: '拆开这条回复' }).click()
  const journey = panel.getByRole('region', { name: '拆开这条回复' })
  const body = await (await response).body()
  const segments = body.toString().match(/"type":"text-delta"/g)?.length
  expect(segments).toBeGreaterThan(1)
  await expect(journey).toContainText(segments + ' 段文字')
  const content = await page.locator('.chat-markdown p').first().innerText()
  await expect(journey.locator('blockquote')).toHaveText(content)
  await button('传输').click()
  // DevTools can re-encode SSE response bodies as strings. Resource Timing
  // reports the actual payload size after HTTP content decoding.
  const size = await page.evaluate(() => performance.getEntriesByName(location.origin + '/api/chat')
    .map(entry => entry instanceof PerformanceResourceTiming ? entry.decodedBodySize : 0)[0])
  expect(size).toBeGreaterThan(0)
  await expect(journey).toContainText(size.toLocaleString('en-US') + ' B')
  await expect(journey).toContainText('finish')
  await button('看这步源码').click()
  await expect(panel.locator('pre')).toContainText('processResponseStream')
  await button('观察').click()
  await button('放慢这条回复').click()
  await button('暂停回放').click()
  const slider = panel.getByRole('slider', { name: '回放进度' })
  await slider.press('Home')
  const player = panel.getByRole('region', { name: '回复慢放' })
  await expect(player).not.toContainText(content)
  const count = Number(await slider.getAttribute('max'))
  for (let i = 1; i < count && !(await player.innerText()).includes('首个文本片段'); i++) await button('下一步').click()
  await expect(player).toContainText('1 段')
  await expect(player).toContainText('0 次')
  await expect(player).toContainText('等待正文更新')
  await expect(player).toContainText('已收到，尚未显示 · ' + content.slice(0, 5))
  await expect(player.locator('blockquote')).not.toContainText(content.slice(0, 5))
  await slider.press('End')
  await expect(player.locator('blockquote')).toHaveText(content)
  await expect(page.locator('.chat-markdown p').first()).toHaveText(content)
  expect(calls).toHaveLength(1)
  await button('退出探索').click()
  await page.reload()
  await expect(page.locator('.chat-markdown p').first()).toHaveText(content)
  await expect(page.getByRole('button', { name: '拆开这条回复' })).toHaveCount(0)
})
