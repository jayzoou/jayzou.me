import type { Page } from '@playwright/test'
import { expect, simulateKnowledgeUpdate, test } from './fixtures'

test.use({ mockApi: false })
const api = '**/api/chat'
const order = '为什么改语序识别？'
const lookup = '/posts/ai/aju-article-lookup/'
const answer = (page: Page) => page.getByRole('article', { name: '助手回复' }).last()
const record = (page: Page) => answer(page).getByRole('region', { name: '工程依据' })
async function ask(page: Page, text: string) {
  await page.locator('#chat-input').fill(text)
  const response = page.waitForResponse(api)
  await page.getByRole('button', { name: '发送', exact: true }).click()
  const result = await response
  expect(result.status()).toBe(200)
  await expect(page.getByRole('button', { name: '发送', exact: true })).toBeVisible()
  return result.request().postDataJSON()
}

test('语序实测保留两种问法和对照组，能回到被排除的公开原表', async ({ page }) => {
  await page.goto('/ask/')
  await ask(page, order)
  await expect(answer(page)).toContainText('0/1 变为 0/0')
  await expect(answer(page)).toContainText('同一章节')
  await expect(answer(page)).toContainText('不能据此估算')
  await expect(record(page)).toContainText('历史实验')
  await record(page).locator('summary').click()
  await expect(record(page)).toContainText('有哪些 RAG 相关文章？ 0 次 → 0 次')
  await expect(record(page)).toContainText('RAG 有哪些相关文章？ 1 次 → 0 次')
  await expect(record(page)).toContainText('RAG 是什么？ 1 次 → 1 次')
  await record(page).getByRole('link', { name: '请求计数' }).click()
  await expect(page).toHaveURL(lookup + '#heading-2')
  await expect(page.locator('#heading-2')).toBeInViewport()
  await expect(page.locator('main table tr').nth(2).locator('td')).toHaveText(['RAG 有哪些相关文章？', '1 次', '0 次'])
})

test('重新选择先预览，取消不请求，确认后只携带原问题和记录标识，保留草稿', async ({ page }) => {
  const calls: unknown[] = []
  page.on('request', r => { if (r.url().endsWith('/api/chat')) calls.push(r.postDataJSON()) })
  await page.goto('/ask/')
  await ask(page, order)
  await page.locator('#chat-input').fill('未发送的草稿')
  const first = record(page)
  const reject = first.getByRole('button', { name: '这条出处不对' })
  await reject.click()
  const confirm = first.getByRole('button', { name: '确认并重新回答' })
  await expect(confirm).toBeDisabled()
  await first.getByRole('combobox').selectOption('site')
  await expect(first).toContainText('没有使用向量数据库')
  await first.getByRole('button', { name: '取消' }).click()
  await expect(confirm).toHaveCount(0)
  await reject.click()
  await first.getByRole('combobox').selectOption('ranking')
  await expect(first).toContainText('我把这个例子连同关键词一起写进初稿')
  await expect(first.getByRole('link', { name: /换个语序/ }).last()).toHaveAttribute('href', lookup + '#heading-3')
  expect(calls).toHaveLength(1)
  await confirm.click()
  await expect(answer(page)).toContainText('写进初稿')
  await expect(answer(page)).toContainText('不能替原问题作证')
  await expect(page.locator('#chat-input')).toHaveValue('未发送的草稿')
  expect(calls).toHaveLength(2)
  expect(calls[1]).toMatchObject({ correction: { id: 'ranking', version: expect.any(String) },
    messages: [{ role: 'user', parts: [{ type: 'text', text: order }] }] })
  expect(JSON.stringify(calls[1])).not.toMatch(/草稿|quote|preview|anchor|初稿|未公开|previousDecision/)
  await page.reload()
  await expect(page.getByRole('region', { name: '工程依据' })).toHaveCount(2)
  await expect(page.getByRole('combobox')).toHaveCount(0)
  expect(calls).toHaveLength(2)
})

test('调研台区分扫描和候选，引用直达原始工具返回', async ({ page }) => {
  await page.goto('/ask/')
  await ask(page, '调研台为什么显示四个？')
  await expect(answer(page)).toContainText('candidates.length')
  await expect(answer(page)).toContainText('扫描了 7 个条目')
  await expect(answer(page)).toContainText('不能推断整个仓库')
  await record(page).getByRole('link', { name: /调研台/ }).click()
  await expect(page).toHaveURL('/posts/ai/research-agent-or-tools/#heading-1')
  await expect(page.locator('main pre').first()).toContainText('"scannedEntries": 7')
  await expect(page.locator('main pre').first()).toContainText('"truncated": false')
})

test('当前检索可核对实现和项目，追问教程时打开向量表定义', async ({ page }) => {
  await page.goto('/ask/')
  await ask(page, '阿橘查询文章用向量数据库吗？')
  await expect(answer(page)).toContainText('没有使用向量数据库')
  await expect(record(page)).toContainText('本站实现')
  await expect(record(page).getByRole('link', { name: /项目资料/ })).toHaveAttribute('href', '/projects/#project-jayzou')
  await record(page).getByRole('link', { name: /本站幕后/ }).click()
  await expect(page.locator('#part-bm25')).toContainText('倒排索引与 BM25')
  await page.goBack()
  await expect(record(page)).toContainText('本站实现')
  const post = await ask(page, '那教程呢？')
  expect(post.previousDecision).toEqual({ id: 'site', version: expect.any(String) })
  await expect(record(page)).toContainText('教程示例')
  await expect(answer(page)).toContainText('pgvector')
  await record(page).getByRole('link', { name: /检索增强生成/ }).click()
  await expect(page).toHaveURL('/posts/ai/rag-knowledge-base/#rag-schema')
  const node = page.getByRole('region', { name: '节点讲解' })
  await expect(node).toContainText('保存向量')
  await node.getByRole('button', { name: /看看代码/ }).click()
  await expect(node).toContainText("vector('embedding'")
})

test('历史记录不支持推测未公开的动机和线上费用，换题不串用', async ({ page }) => {
  await page.goto('/ask/')
  await ask(page, 'Jay 怎么排查 RAG 找错文章？')
  await expect(answer(page)).toContainText('概念教程掉到第二名')
  await expect(record(page).getByRole('link', { name: /换个语序/ })).toHaveAttribute('href', lookup + '#heading-3')
  await ask(page, '他私下的真实动机是什么？')
  await expect(answer(page)).toContainText('没有披露')
  await ask(page, order)
  await ask(page, '线上省了多少钱？')
  await expect(answer(page)).toContainText('没有公开的线上用量和账单')
  await ask(page, 'Jay 对比全文和检索后怎么选？')
  await expect(record(page)).toContainText('一般建议')
  await expect(answer(page)).toContainText('7,200、694、1,344')
  await ask(page, 'RAG 是什么？')
  await expect(record(page)).toHaveCount(0)
  await expect(answer(page).getByRole('link', { name: /检索增强生成/ }).first()).toBeVisible()
})

test('浏览器与 API 知识版本不同时不能打开旧证据或确认重选', async ({ page }) => {
  await simulateKnowledgeUpdate(page)
  await page.goto('/ask/')
  await ask(page, order)
  await expect(answer(page)).toContainText('版本已变化')
  await expect(answer(page).getByRole('link')).toHaveCount(0)
  await expect(answer(page).getByRole('button', { name: '这条出处不对' })).toHaveCount(0)
})

const whyCross = '既然补查能找到更多依据，为什么默认关闭？'

test('补查、固定分解和始终查找有各自的对照，默认值与历史试验分开，换题不继承', async ({ page }) => {
  await page.goto('/ask/')
  await ask(page, whyCross)
  await expect(answer(page)).toContainText('固定比较仍可直接使用')
  await expect(record(page)).toContainText('本站实现')
  await expect(record(page).getByRole('link').first()).toHaveAttribute('href', '/projects/#aju-cross-policy')
  const second = await ask(page, '当时多答对几题？')
  expect(second.previousDecision).toEqual({ id: 'crossDefault', version: expect.any(String) })
  await expect(record(page)).toContainText('历史实验')
  await expect(answer(page)).toContainText('相对固定分解，按需补查多答全 4 题')
  await expect(answer(page)).toContainText('1、3、7 题')
  await expect(record(page).getByRole('link').first()).toHaveAttribute('href', '/projects/#aju-cross-result')
  await ask(page, '模型判断比固定查找好在哪里？')
  await expect(answer(page)).toContainText('没观察到模型判断比始终查找更好')
  await expect(answer(page)).toContainText('查找次数和停止原因逐题相同')
  await expect(record(page).getByRole('link').first()).toHaveAttribute('href', '/projects/#aju-cross-replay')
  await ask(page, '现在默认开了吗？')
  await expect(answer(page)).toContainText('AI_CROSS_REFERENCE')
  await expect(answer(page)).toContainText('7 次全部超时')
  await expect(answer(page)).toContainText('无法据此确认线上开关')
  await page.getByRole('button', { name: '这次怎么答的' }).click()
  const panel = page.getByRole('region', { name: '这次怎么答的' })
  await expect(panel).toContainText('模型请求 0 次')
  await ask(page, '采样率答错后，Jay 为何没再补查？')
  await expect(answer(page)).toContainText('210 提到 420')
  await expect(record(page)).not.toContainText('补查开关')
  await ask(page, 'RAG 是什么？')
  await expect(record(page)).toHaveCount(0)
  await expect(answer(page).getByRole('link', { name: /检索增强生成/ }).first()).toBeVisible()
})

test('公开补查依据可逐项回到项目原文，窄屏可读，返回提问只填草稿', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 620 })
  const calls: string[] = []
  page.on('request', r => { if (r.url().endsWith('/api/chat')) calls.push(r.url()) })
  await page.goto('/ask/')
  await ask(page, whyCross)
  const checks = [
    ['失败配置', 'timeout', '7 次决策全部超时'],
    ['替身回放', 'replay', '始终返回 lookup'],
    ['答全题数', 'result', '分别答全 0、0、3 题'],
    ['样本与计分', 'sample', '对象和值都正确才算答全'],
    ['三种做法', 'method', '允许模型决定是否再查一次'],
    ['当前默认值', 'policy', 'AI_CROSS_REFERENCE 默认关闭'],
  ] as const
  for (const [label, key, expected] of checks) {
    const card = record(page)
    const summary = card.locator('summary')
    await expect(summary).toBeVisible()
    if (!await card.locator('details[open]').count()) await summary.click()
    const proof = card.getByRole('link', { name: label, exact: true })
    const quote = await proof.locator('..').locator('div').innerText()
    await proof.click()
    await expect(page).toHaveURL('/projects/#aju-cross-' + key)
    const item = page.locator('#aju-cross-' + key)
    await expect(item).toBeInViewport()
    await expect(item.locator('dd')).toHaveText(quote)
    await expect(item).toContainText(expected)
    if (key !== 'policy') await page.goBack()
  }
  const region = page.getByRole('region', { name: '阿橘补查实验' })
  await expect(region.getByRole('row').last().getByRole('cell')).toHaveText(['1', '3', '7'])
  expect(await region.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  await region.getByRole('link', { name: /问阿橘/ }).click()
  await expect(page.locator('#chat-input')).toHaveValue('阿橘补查时，模型判断和始终查找有什么区别？')
  expect(calls).toHaveLength(1)
})

test('补查证据缺锚点或前后端版本不一致时不提供失效链接或重选操作', async ({ page }) => {
  const index = await (await page.request.get('/reading-index.json')).json()
  for (const update of [{ ...index, anchors: { ...index.anchors, '/projects/': ['aju-cross-policy'] } },
    { ...index, version: index.version + '-next' }]) {
    await page.route('**/reading-index.json', route => route.fulfill({ json: update }))
    await page.goto('/ask/')
    await ask(page, whyCross)
    await expect(answer(page)).toContainText('出处缺失或版本已变化')
    await expect(answer(page).getByRole('link')).toHaveCount(0)
    await expect(answer(page).getByRole('button', { name: '这条出处不对' })).toHaveCount(0)
  }
})
