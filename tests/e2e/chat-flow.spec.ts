import { test, expect } from './fixtures'
import type { Page } from '@playwright/test'

test.use({ mockApi: false })
async function home(page: Page) {
  await page.goto('/')
  await expect(page.getByRole('button', { name: '介绍一下 Jay 的技术背景' })).toBeEnabled()
  return page.getByRole('complementary', { name: '拆开看看' })
}

test('the inspector follows the actual chat stream and replays without new requests', async ({ page }) => {
  const panel = await home(page)
  const sent: string[] = []
  page.on('request', r => { if (r.url().endsWith('/api/chat')) sent.push(r.postData() ?? '') })
  const response = page.waitForResponse(r => r.url().endsWith('/api/chat'))
  await page.getByLabel('向 Jay 的助手提问').fill('讲讲闭包，推荐相关文章')
  await page.getByRole('button', { name: '发送', exact: true }).click()
  await page.getByRole('button', { name: '拆解回复' }).click()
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
  await page.getByRole('button', { name: '直接看实现' }).click()
  await panel.getByRole('button', { name: /AI 助手.*流式对话/ }).click()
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
    await page.getByRole('button', { name: '介绍一下 Jay 的技术背景' }).click()
    await page.getByRole('button', { name: '发送', exact: true }).click()
    await page.getByRole('button', { name: '拆解回复' }).click()
    await expect(panel.getByText('组装请求')).toBeVisible()
    await panel.getByRole('button', { name: '退出探索' }).click()
    await page.getByRole('button', { name: '停止生成' }).click()
    await page.getByRole('button', { name: '拆解回复' }).click()
    await expect(panel.getByRole('list', { name: '本轮事件' })).toContainText('已停止')
    release()
    await panel.getByRole('button', { name: '退出探索' }).click()
    await page.getByRole('button', { name: '重试回复' }).click()
    await page.getByRole('button', { name: '拆解回复' }).click()
    await expect(panel.getByText('重试提问')).toBeVisible()
    await expect(panel.getByText('最终渲染')).toBeVisible()
    await expect(panel.getByText('本页第 2 次请求')).toBeVisible()
  } finally { release() }
})

test('an observer opened before submission leaves the real composer accessible and distinguishes a broken stream', async ({ page }) => {
  const panel = await home(page)
  await page.getByRole('button', { name: '直接看实现' }).click()
  await panel.getByRole('button', { name: /AI 助手.*流式对话/ }).click()
  await panel.getByRole('button', { name: /去首页输入框/ }).click()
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
  await page.getByRole('button', { name: '拆解回复' }).click()
  const list = panel.getByRole('list', { name: '本轮事件' })
  await expect(list).toContainText('最终渲染')
  await expect(list).toContainText('工具 #1 · 文章推荐 · 结果校验通过')
  await expect(list).toContainText('模型调用')
  await list.getByText('拆解 RAG 检索').click()
  const ranking = list.getByRole('region', { name: 'RAG 检索实验' })
  await expect(ranking).toContainText('原版 3 篇 → 试算 3 篇')
  await ranking.getByRole('slider', { name: /保留上限/ }).press('Home')
  await expect(ranking).toContainText('试算 1 篇')
  await ranking.getByRole('slider', { name: /追加最低分/ }).press('End')
  await expect(ranking).toContainText('试算 0 篇')
  await ranking.getByRole('button', { name: '恢复原版' }).click()
  await expect(ranking).toContainText('试算 3 篇')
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
  await page.getByRole('button', { name: '拆解回复' }).click()
  const list = panel.getByRole('list', { name: '本轮事件' })
  await expect(list).toContainText('工具 #2 · 公开简历 · 工具执行失败')
  await expect(list).toContainText('工具 #1 · 文章推荐 · 结果校验通过')
  await expect(list).toContainText('已收到 1 个工具结果，继续生成')
  await expect(list).not.toContainText('private-')
})
