import { test as base, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { createUIMessageStreamResponse, type UIMessageChunk } from 'ai'
import { z } from 'zod'
import { contractVersion, knowledgeIndexSchema, knowledgeSchema, knowledgeShardSchema } from '../../shared/ai/contracts'

// The linked article may fetch the index again during navigation. Reuse the same simulated release.
export async function simulateKnowledgeUpdate(page: Page) {
  const response = await page.request.get('/reading-index.json')
  expect(response.ok()).toBe(true)
  const current = await response.json()
  const json = { ...current, version: current.version + '-next' }
  await page.route('**/reading-index.json', route => route.fulfill({ json }))
}

export async function openExplorer(page: Page) {
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const nav = page.getByRole('navigation', { name: '主导航' })
  const button = nav.getByRole('button', { name: '本站幕后' })
  const more = nav.getByText('更多', { exact: true })
  await more.click()
  await button.click()
  return more
}

export async function inspectChat(page: Page) {
  await openExplorer(page)
  await page.getByRole('complementary', { name: '拆开看看' }).getByRole('button', { name: /AI 助手.*流式对话/ }).click()
}

const requestSchema = z.object({ messages: z.array(z.object({ parts: z.array(z.object({ type: z.string(), text: z.string().optional() }).passthrough()) })).optional(), articlePath: z.string().optional() })

// Contract fixtures provide deterministic UI scenarios. The integration tests use the compiled API.
async function fixtureResponse(pathname: string, body: unknown) {
  const input = requestSchema.parse(body)
  const dataDir = 'build/api/server/data/'
  const index = knowledgeIndexSchema.parse(JSON.parse(readFileSync(`${dataDir}knowledge.json`, 'utf8')))
  const knowledge = knowledgeSchema.parse({ version: index.version, articles: index.shards.flatMap(shard => knowledgeShardSchema.parse(JSON.parse(readFileSync(`${dataDir}${shard.file}`, 'utf8'))).articles) })
  const article = knowledge.articles.find(item => pathname.endsWith('/insights') ? item.path.replace(/\/$/, '') === input.articlePath?.replace(/\/$/, '') : item.path === '/posts/js_core/')
  if (!article) throw new Error('Fixture requires a published article')
  const source = { path: article.path, title: article.title, description: article.description, anchor: article.sections[0]?.anchor || '', excerpt: article.sections[0]?.text.slice(0, 180) || article.description }
  const events: UIMessageChunk[] = [{ type: 'start', messageId: 'fixture-answer', messageMetadata: { contractVersion } }]
  const text = input.messages?.at(-1)?.parts.map(part => part.text || '').join('') || ''
  const tool = (toolName: string, input: unknown, output: unknown) => events.push({ type: 'tool-input-available', toolCallId: 'fixture-tool', toolName, input }, { type: 'tool-output-available', toolCallId: 'fixture-tool', output })
  if (pathname.endsWith('/insights')) {
    events.push({ type: 'data-insight', data: { articlePath: article.path, contentVersion: knowledge.version, points: ['闭包保留词法作用域。', '闭包可以封装私有状态。', '具体示例请阅读原文。'], nodes: [{ id: 'n0', label: article.title, parentId: null }, { id: 'n1', label: '词法作用域', parentId: 'n0' }], sources: [source] } })
  } else {
    events.push({ type: 'text-start', id: 'fixture-text' }, { type: 'text-delta', id: 'fixture-text', delta: '以下内容来自公开资料与站内文章。' }, { type: 'text-end', id: 'fixture-text' })
    if (/介绍|技能|简历/.test(text)) tool('showResumeSection', { section: 'overview' }, { section: 'overview', profile: { name: 'Jay Zou', intro: '个人学习笔记与交互演示站点。工作、教育经历和技能履历尚未配置。', skills: [], experience: [], education: [], projects: [], links: [{ label: 'GitHub', url: 'https://github.com/jayzoou' }] } })
    else tool('recommendArticles', { query: text }, { articles: [source] })
  }
  events.push({ type: 'finish', finishReason: 'stop' })
  const response = createUIMessageStreamResponse({ stream: new ReadableStream({ start(controller) { for (const event of events) controller.enqueue(event); controller.close() } }) })
  const headers: Record<string, string> = {}
  response.headers.forEach((value, key) => { headers[key] = value })
  return { status: 200, headers, body: await response.text() }
}

export const test = base.extend<{ browserDiagnostics: void; mockApi: boolean; expectedChatPath: string; expectedChatStatus: number | undefined }>({
  mockApi: [process.env.E2E_REAL_API !== '1', { option: true }],
  expectedChatPath: ['/api/chat', { option: true }],
  expectedChatStatus: [undefined, { option: true }],
  browserDiagnostics: [async ({ baseURL, page, mockApi, expectedChatPath, expectedChatStatus }, use, testInfo) => {
    const errors: string[] = []
    const isChatEndpoint = (url: string) => !!url && new URL(url).pathname === expectedChatPath && new URL(url).origin === baseURL
    page.on('pageerror', error => errors.push(`pageerror: ${error.message}`))
    page.on('console', message => {
      if (expectedChatStatus && isChatEndpoint(message.location().url) &&
        message.text().startsWith(`Failed to load resource: the server responded with a status of ${expectedChatStatus} (`)) return
      if (message.type() === 'error') errors.push(`console: ${message.text()}`)
    })
    page.on('response', response => {
      if (response.status() === expectedChatStatus && isChatEndpoint(response.url())) return
      if (new URL(response.url()).origin === baseURL && response.status() >= 400) {
        errors.push(`HTTP ${response.status()}: ${response.url()}`)
      }
    })
    await page.route('**/api/**', async route => {
      const api = new URL(route.request().url())
      if (api.pathname === '/api/activity' && mockApi) return route.fulfill({ json: [] })
      if (api.pathname === '/api/desk-weather' && mockApi) return route.fulfill({ status: 204 })
      if (mockApi) return route.fulfill(await fixtureResponse(api.pathname, route.request().postDataJSON()))
      if (api.origin === baseURL) return route.fallback()
      errors.push('API integration smoke requires the local preview. Rebuild with an empty VITE_API_BASE_URL.')
      return route.abort()
    })
    await use()
    if (errors.length) {
      await testInfo.attach('browser-errors', { body: errors.join('\n'), contentType: 'text/plain' })
    }
    expect(errors, 'browser errors, hydration errors, and missing local resources').toEqual([])
  }, { auto: true }],
})

export { expect }
