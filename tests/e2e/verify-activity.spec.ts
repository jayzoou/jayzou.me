import type { Page } from '@playwright/test'
import { test, expect, simulateKnowledgeUpdate } from './fixtures'

test.use({ mockApi: false })

async function ask(page: Page, question: string) {
  await page.goto('/ask/')
  await page.locator('#chat-input').fill(question)
  await page.getByRole('button', { name: '发送', exact: true }).click()
}

test('解释问题等读者打开探针，只改用户取消即可对照，不发真实调用、不保存参数', async ({ page }) => {
  const posts: string[] = []
  page.on('request', req => { if (req.method() === 'POST') posts.push(new URL(req.url()).pathname) })
  await ask(page, '工具超时和用户取消有什么区别？')
  const launch = page.getByRole('button', { name: /带我验证.*Agent/ })
  await expect(launch).toBeVisible()
  const dialog = page.getByRole('dialog', { name: /Agent/ })
  await expect(dialog).toHaveCount(0)
  await launch.click()
  await expect(dialog).toContainText('工具耗时 2 秒')
  const status = dialog.getByRole('status')
  await expect(status).toContainText('TOOL_TIMEOUT · 300 ms')
  await expect(status).toContainText('允许继续')
  const cancel = dialog.getByRole('checkbox', { name: /100 ms/ })
  await expect(cancel).toBeFocused()
  await cancel.check()
  await expect(status).toContainText('cancelled · 100 ms')
  await expect(status).toContainText('不可继续')
  await expect(dialog).toContainText('刚才的变化 · 100 ms 用户取消 关闭 → 开启')
  await dialog.getByRole('button', { name: '复位' }).click()
  await expect(cancel).not.toBeChecked()
  await expect(dialog).not.toContainText('刚才的变化')
  await expect(status).toContainText('TOOL_TIMEOUT')
  await cancel.check()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(launch).toBeFocused()
  await launch.click()
  await expect(cancel).not.toBeChecked()
  await page.reload()
  await expect(launch).toBeVisible()
  await expect(dialog).toHaveCount(0)
  expect(posts).toEqual(['/api/chat'])
})

test('明确打开实验直接进入，恢复对话时仅保留入口，旧版本只能回到可用节点', async ({ page }) => {
  let count = 0
  page.on('request', req => { if (req.url().endsWith('/api/chat')) count++ })
  await page.goto('/ask/')
  await page.getByRole('button', { name: /打开图书馆引用实验/ }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(count).toBe(0)
  await page.getByRole('button', { name: '发送', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: /图书馆/ })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: '返回原处' }).click()
  await expect(dialog).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('button', { name: /带我验证/ })).toBeVisible()
  await expect(dialog).toHaveCount(0)
  await simulateKnowledgeUpdate(page)
  await page.reload()
  const fallback = page.getByRole('link', { name: /实验版本已变化/ })
  await expect(fallback).toHaveAttribute('href', '/posts/ai/rag-knowledge-base/#rag-number')
  await expect(page.getByRole('button', { name: /带我验证/ })).toHaveCount(0)
  await fallback.click()
  await expect(page.getByRole('region', { name: '节点讲解' })).toContainText('检查引用')
  expect(count).toBe(1)
})

for (const [path, subject] of [
  ['/posts/ai/full-context-or-retrieval/', '图书馆'],
  ['/posts/ai/rag-knowledge-base/#rag-number', '图书馆'],
  ['/posts/ai/agent-loop-guardrails-mcp/#agent-cancel', 'Agent'],
]) {
  test('关闭问答也可直接动手，保留原地址 ' + path, async ({ page }) => {
    const calls: string[] = []
    await page.route('**/api/**', route => { calls.push(route.request().url()); return route.abort() })
    await page.goto(path)
    const open = page.getByRole('button', { name: new RegExp('^' + subject + ' ·') })
    await open.click()
    const dialog = page.getByRole('dialog', { name: new RegExp(subject) })
    await expect(dialog).toContainText('本地模拟')
    if (subject === 'Agent') {
      await dialog.getByRole('checkbox').check()
      await expect(dialog.getByRole('status')).toContainText('cancelled')
    } else {
      await dialog.getByRole('button', { name: 'index', exact: true }).click()
      await expect(dialog.getByRole('status')).toContainText('错引')
    }
    await dialog.getByRole('button', { name: '返回原处' }).click()
    await expect(open).toBeFocused()
    await expect(page).toHaveURL(path)
    expect(calls).toEqual([])
  })
}

test('即使知识快照未变，旧实验修订也不能自动执行', async ({ page }) => {
  await page.route('**/api/chat', async route => {
    const response = await route.fetch()
    const body = (await response.text()).replace(/"revision":\d+/, '"revision":999')
    await route.fulfill({ response, body })
  })
  await ask(page, '打开 Agent 超时实验')
  await expect(page.getByRole('link', { name: /实验版本已变化/ })).toHaveAttribute('href',
    '/posts/ai/agent-loop-guardrails-mcp/#agent-cancel')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /带我验证/ })).toHaveCount(0)
})
