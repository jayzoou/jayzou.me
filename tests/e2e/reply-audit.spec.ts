import type { Page } from '@playwright/test'
import { expect, simulateKnowledgeUpdate, test } from './fixtures'

test.use({ mockApi: false })
const find = '有哪些关于 RAG 的文章？'
const count = '刚才这条回复用了大模型吗？'
const why = '为什么推荐这一篇？'
const api = '**/api/chat'
const audit = (page: Page) => page.getByRole('region', { name: '这次怎么答的' })
const button = (page: Page) => page.getByRole('button', { name: '这次怎么答的' })

async function send(page: Page, text: string) {
  await page.locator('#chat-input').fill(text)
  await page.getByRole('button', { name: '发送', exact: true }).click()
  await expect(page.locator('#chat-input')).toHaveValue('')
  await expect(page.getByRole('button', { name: '发送', exact: true })).toBeVisible()
}
function requests(page: Page) {
  const bodies: string[] = []
  page.on('request', r => { if (r.url().endsWith('/api/chat')) bodies.push(r.postData() ?? '') })
  return bodies
}

test('追问直接读取原请求，目录匹配、真实选段、重放和下一轮文章指代互不干扰', async ({ page }) => {
  const posts = requests(page)
  await page.goto('/ask/')
  const first = page.waitForResponse(api)
  await send(page, find)
  const body = await (await first).text()
  expect(body).not.toContain('"stage":"model"')
  const source = JSON.parse(body.split('\n').find(line => line.includes('"type":"tool-output-available"'))!.slice(6)).output.articles[0]
  await send(page, count)
  const panel = audit(page)
  await expect(panel).toBeInViewport()
  await expect(panel).toContainText('本页第 1 次请求')
  await expect(panel).toContainText('站内直达 · 模型请求 0 次')
  await expect(panel).toContainText('卡片由站点附上')
  await expect(page.getByRole('log')).not.toContainText('想继续看哪一篇')
  await send(page, why)
  await expect(panel.getByText(/标题包含检索短语/)).toBeVisible()
  await expect(panel).toContainText('没有记录其他候选被淘汰的原因')
  await expect(panel.getByRole('link').first()).toHaveAttribute('href', source.path + '#' + source.anchor)
  await expect(panel).toContainText(source.chunkId)
  await expect(page.locator('[data-chat-turn]')).toHaveCount(1)
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('jay-ai-chat-v1'))).not.toContain(why)
  await page.getByRole('button', { name: '拆开这条回复' }).click()
  const replay = page.getByRole('complementary', { name: '拆开看看' })
  await replay.getByRole('button', { name: '回放', exact: true }).click()
  await replay.getByRole('slider', { name: '回放进度' }).press('End')
  await expect(replay.getByRole('list', { name: '本轮事件' })).toContainText('目录命中')
  await replay.getByRole('button', { name: '退出探索' }).click()
  expect(posts).toHaveLength(1)
  await send(page, '第一篇讲了什么？')
  expect(posts).toHaveLength(2)
  expect(posts[1]).not.toContain(count)
  expect(posts[1]).not.toContain(why)
  expect(posts[1]).toContain(source.chunkId)
  await expect(panel).toHaveCount(0)
  await button(page).click()
  await expect(panel).toContainText('本页第 2 次请求')
  await expect(panel).toContainText('模型请求 1 次')
})

test('回复旁查看讲解依据，保留草稿和真正的选段，刷新与撤销不复活观测', async ({ page }) => {
  const posts = requests(page)
  await page.goto('/ask/')
  await send(page, 'RAG 是什么？')
  await page.locator('#chat-input').fill('保留这份草稿')
  await button(page).click()
  const panel = audit(page)
  await expect(panel).toContainText('模型流程 · 模型请求 1 次')
  await panel.locator('summary').click()
  await expect(panel).toContainText('站点附加出处 · 1 条')
  await expect(panel).toContainText('发起请求不代表服务商成功返回或已计费')
  await expect(panel.getByRole('link')).toHaveCount(1)
  await expect(page.locator('#chat-input')).toHaveValue('保留这份草稿')
  await page.getByRole('button', { name: '新对话' }).click()
  await page.getByRole('button', { name: '撤销新建' }).click()
  await expect(button(page)).toHaveCount(0)
  await send(page, count)
  await expect(page.getByText(/本页没有这条回复的观测记录/)).toBeVisible()
  await send(page, '为什么改语序识别？')
  await button(page).click()
  await expect(panel).toContainText('站内直达')
  await page.reload()
  await expect(page.getByRole('log')).toContainText('0/1 变为 0/0')
  await expect(button(page)).toHaveCount(0)
  await expect(panel).toHaveCount(0)
  await send(page, '你刚才真的调用模型了吗？')
  await expect(page.getByText(/无法核实。请先在这里提问/)).toBeVisible()
  expect(posts).toHaveLength(2)
})

test('公开实录里的工具卡由站点附上，历史读数不会借给本页', async ({ page }) => {
  const posts = requests(page)
  await page.goto('/ask/#explore=reply-demo')
  const replay = page.getByRole('complementary', { name: '拆开看看' })
  await expect(replay).toContainText('录制时关闭了生成服务，站内直达，模型请求 0 次')
  await expect(replay).toContainText('推荐卡由站点通过工具消息附上')
  await replay.getByRole('button', { name: '观察', exact: true }).click()
  await replay.getByRole('button', { name: '生成', exact: true }).click()
  await expect(replay).toContainText('收到卡片本身不能证明模型调用过工具')
  await replay.getByRole('button', { name: '退出探索' }).click()
  await send(page, count)
  await expect(page.getByText(/本页没有这条回复的观测记录/)).toBeVisible()
  expect(posts).toHaveLength(0)
})

const live = { stage: 'route', mode: 'live' }
const model = { stage: 'model' }
function stream(events: unknown[], models?: number, broken = false) {
  const rows = [{ type: 'start' }, ...events.map(data => ({ type: 'data-chatTrace', transient: true, data })),
    { type: 'text-start', id: 't' }, { type: 'text-delta', id: 't', delta: '测试文字' }, { type: 'text-end', id: 't' }]
  if (models !== undefined) rows.push({ type: 'data-chatTrace', transient: true, data: { stage: 'end', reports: events.length, models, toolEvents: 0 } })
  const end = broken ? '' : 'data: {"type":"finish","finishReason":"stop"}\n\ndata: [DONE]\n\n'
  return { contentType: 'text/event-stream', body: rows.map(row => 'data: ' + JSON.stringify(row) + '\n\n').join('') + end }
}

test('预算、关闭、工具往返与模型超时分别计数，解释不追加请求', async ({ page }) => {
  const posts = requests(page)
  await page.goto('/ask/')
  for (const [events, calls, reason] of [
    [[{ stage: 'fallback', reason: 'offline' }], 0, '生成服务未开启'],
    [[live, { stage: 'fallback', reason: 'quota' }], 0, '可用额度不足'],
    [[live, model, { stage: 'fallback', reason: 'timeout' }], 1, '模型回复超时'],
    [[live, model, model, model], 3, '模型流程'],
  ] as const) {
    await page.route(api, route => route.fulfill(stream([...events], calls)), { times: 1 })
    await send(page, '讲解请求')
    await send(page, '刚才的回答调用了几次模型？')
    await expect(audit(page)).toContainText(reason)
    await expect(audit(page)).toContainText('模型请求 ' + calls + ' 次')
    await expect(audit(page)).not.toContainText('站内直达')
  }
  expect(posts).toHaveLength(4)
})

test('缺少事件、混入非法字段、超出上限或意外断流时不猜总数', async ({ page }) => {
  await page.goto('/ask/')
  for (const [response, minimum] of [
    [stream([]), '未知'],
    [stream([live], 1), '未知'],
    [stream([live, model]), '至少 1 次'],
    [stream([live, model, { stage: 'model', prompt: 'private-prompt' }], 1), '至少 1 次'],
    [stream([live, model, ...Array.from({ length: 14 }, () => ({ stage: 'search', method: 'tool', duration: 0, paths: [] })), model], 2), '至少 1 次'],
    [stream([live, model], undefined, true), '至少 1 次'],
  ] as const) {
    await page.route(api, route => route.fulfill(response), { times: 1 })
    await send(page, '继续')
    await button(page).click()
    await expect(audit(page)).toContainText('模型请求 ' + minimum)
    await expect(audit(page)).toContainText('记录不完整')
    await expect(audit(page)).not.toContainText('private-prompt')
  }
  await expect(audit(page)).toContainText('回复中断')
  await send(page, why)
  await expect(audit(page)).toContainText('无法确认推荐依据')
})

test('普通技术问题仍发请求，本地路线和离页后不能借用此前的解释', async ({ page }) => {
  const posts = requests(page)
  await page.goto('/ask/')
  await send(page, find)
  await send(page, '刚才用了多少 token？')
  await expect(audit(page)).toContainText('无法核实费用')
  await send(page, '怎么调用大模型？')
  expect(posts).toHaveLength(2)
  await send(page, '我刚入门，帮我规划一条 15 分钟的闭包学习路线')
  await expect(page.locator('.study-card')).toBeVisible()
  await expect(button(page)).toHaveCount(0)
  await send(page, count)
  await expect(page.getByText(/本页没有这条回复的观测记录/)).toBeVisible()
  await send(page, find)
  await button(page).click()
  await expect(audit(page)).toContainText('站内直达')
  await page.getByRole('navigation', { name: '主导航' }).getByRole('link', { name: '文章', exact: true }).click()
  await expect(page).toHaveURL(/\/posts\/$/)
  await expect(button(page)).toHaveCount(0)
  await page.goBack()
  await expect(page.getByRole('log')).toContainText('RAG')
  await expect(audit(page)).toHaveCount(0)
  await send(page, count)
  await expect(page.getByText(/本页没有这条回复的观测记录/)).toBeVisible()
  expect(posts).toHaveLength(3)
})

test('主动停止只能说明浏览器已停止，重试建立独立记录', async ({ page }) => {
  const posts = requests(page)
  await page.goto('/ask/')
  let unblock = () => {}
  const pending = new Promise<void>(r => { unblock = r })
  await page.route(api, async route => {
    await pending
    await route.abort().catch(() => {})
  }, { times: 1 })
  try {
    const request = page.waitForRequest(api)
    await page.locator('#chat-input').fill(find)
    await page.getByRole('button', { name: '发送', exact: true }).click()
    await request
    await page.getByRole('button', { name: '停止生成' }).click()
    await send(page, count)
    await expect(audit(page)).toContainText('用户停止')
    await expect(audit(page)).toContainText('模型请求 未知')
    unblock()
    await page.getByRole('button', { name: '重试回复' }).click()
    await expect(audit(page)).toHaveCount(0)
    await button(page).click()
    await expect(audit(page)).toContainText('本页第 2 次请求 · 重试')
    await expect(audit(page)).toContainText('模型请求 0 次')
    expect(posts).toHaveLength(2)
  } finally { unblock() }
})

const lab = (page: Page) => audit(page).getByRole('region', { name: 'RAG 检索实验' })
async function investigate(page: Page) {
  await button(page).click()
  await audit(page).getByRole('button', { name: '研究检索过程' }).click()
  await expect(lab(page)).toBeVisible()
  return lab(page)
}

test('同一回复区分初筛、采用、模型输入与可见编号，明确确认后才能在原候选上重排', async ({ page }) => {
  const posts = requests(page)
  await page.goto('/ask/')
  await send(page, 'RAG 是什么？')
  const text = await page.getByRole('article', { name: '助手回复' }).last().innerText()
  await page.locator('#chat-input').fill('下一题的草稿')
  const panel = await investigate(page)
  const auditPanel = audit(page)
  await auditPanel.getByText('核对推荐与调用依据').click()
  await expect(auditPanel).toContainText('任务分流 · 单段阅读')
  await expect(auditPanel).toContainText('通过筛选，本次只取首项')
  await expect(auditPanel).toContainText('请求附带的初始资料 · RAG')
  await expect(auditPanel).toContainText('站点附加出处 · 1 条')
  await expect(auditPanel).toContainText('正文没有可点击的编号引用')
  await expect(panel.getByRole('slider')).toHaveCount(0)
  await panel.getByRole('button', { name: '确认仅在本页试算' }).click()
  await expect(panel).toContainText('试算首位 · RAG')
  await panel.getByRole('button', { name: '只按正文贡献排序' }).click()
  await expect(panel).toContainText('试算首位 · 换个语序')
  await panel.getByRole('slider', { name: /保留上限/ }).press('Home')
  await expect(panel).toContainText('试算 1 篇')
  await expect(panel.getByRole('button', { name: /分享/ })).toHaveCount(0)
  await panel.getByRole('button', { name: '恢复原版' }).click()
  await expect(panel).toContainText('试算首位 · RAG')
  await expect(page.locator('#chat-input')).toHaveValue('下一题的草稿')
  expect(await page.getByRole('article', { name: '助手回复' }).last().innerText()).toBe(text)
  expect(posts).toHaveLength(1)
  expect(page.url()).not.toContain('#')
  expect(await page.evaluate(() => sessionStorage.getItem('jay-ai-chat-v1'))).not.toMatch(/"ranking"|"citations"|"data-chatTrace"/)
  await page.reload()
  await expect(page.getByRole('log')).toContainText('RAG')
  await expect(button(page)).toHaveCount(0)
  await expect(lab(page)).toHaveCount(0)
})

test('公开离线对照可以核对候选、截断、重排退化和缺候选，练习需同时找到原记录与原因', async ({ page }) => {
  const posts = requests(page)
  await page.goto('/ask/')
  await send(page, '有哪些关于 RAG 的文章？')
  const panel = await investigate(page)
  const click = (name: string | RegExp) => panel.getByRole('button', { name }).click()
  await expect(panel).toContainText('本轮查的是目录，缺少正文排名记录，不可直接比较')
  await expect(panel.getByRole('button', { name: '确认仅在本页试算' })).toHaveCount(0)
  await expect(panel.getByRole('region', { name: 'RRF 融合候选' })).toContainText('遇到 100 还要往左找')
  await expect(panel.getByRole('button', { name: /RRF 融合/ })).toContainText('第 3 名被截断')
  await click(/融合后重排/)
  await expect(panel.getByRole('region', { name: '融合后重排候选' })).toContainText('输入 · 4b861492 · 目标原句')
  await click('遮住后文')
  await expect(panel).toContainText('两路候选都缺这一段')
  await expect(panel.getByRole('link', { name: /核对原句/ })).toHaveAttribute('href', '/posts/ai/how-attention-works/#heading-2')
  await expect(panel.getByRole('button', { name: /未召回/ })).toHaveCount(4)
  await click('换坐垫')
  await expect(panel).toContainText('重排反而降到第四')
  await click('独立练习')
  await expect(panel.getByText(/融合后排第五/)).toHaveCount(0)
  const submit = panel.getByRole('button', { name: '核对判断' })
  await panel.getByLabel('丢失环节').selectOption('超过输入上限')
  await expect(submit).toBeDisabled()
  await panel.getByLabel('对应的融合记录').selectOption('4')
  await submit.click()
  await expect(panel.getByRole('status')).toContainText('再核对一下')
  await panel.getByLabel('对应的融合记录').selectOption('5')
  await panel.getByLabel('丢失环节').selectOption('两路都没有召回')
  await submit.click()
  await expect(panel.getByRole('status')).toContainText('再核对一下')
  await panel.getByLabel('丢失环节').selectOption('超过输入上限')
  await submit.click()
  await expect(panel.getByRole('status')).toContainText('判断正确')
  await expect(panel).toContainText('第六')
  await expect(audit(page)).toContainText('站内直达 · 模型请求 0 次')
  expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  expect(posts).toHaveLength(1)
})

test('仅按实际可点击的编号核对引用，版本失效不会把附加出处计入正文', async ({ page }) => {
  const posts = requests(page)
  for (const stale of [false, true]) {
    if (stale) await simulateKnowledgeUpdate(page)
    await page.goto('/ask/')
    await send(page, '阿橘和教程分别怎样检索？')
    const links = page.getByRole('article', { name: '助手回复' }).last().locator('a.citation')
    await expect(links).toHaveCount(stale ? 0 : 2)
    await button(page).click()
    await audit(page).getByText('核对推荐与调用依据').click()
    await expect(audit(page)).toContainText('任务分流 · 比较两处依据')
    await expect(audit(page)).toContainText('站点附加出处 · 2 条')
    await expect(audit(page)).toContainText(stale ? '正文没有可点击的编号引用' : '正文可点击的引用 【1】、【2】')
    await expect(audit(page)).toContainText('结论是否受支持仍需对照原文')
    await expect(audit(page)).toContainText('站内直达 · 模型请求 0 次')
  }
  expect(posts).toHaveLength(2)
})

test('旧快照、缺候选和断流单独标明，不借用公开案例中的分数或请求数', async ({ page }) => {
  await page.goto('/ask/')
  const ranking = { matched: 1, scanned: 1, groups: 1, required: 1, candidates: [{
    path: '/posts/js_core/', score: 12, title: 12, description: 0, heading: 0, body: 0, section: 1, related: false,
  }] }
  const search = { stage: 'search', method: 'search', version: 'other', duration: 2, paths: [], ranking }
  for (const [event, reason, broken] of [
    [search, '知识快照不同', false], [{ ...search, ranking: { ...ranking, candidates: [] } }, '缺少候选记录', false],
    [search, '本轮观测不完整', true],
  ] as const) {
    await page.route(api, r => r.fulfill(stream([live, event, model], 1, broken)), { times: 1 })
    await send(page, '找资料')
    const panel = await investigate(page)
    await expect(panel).toContainText(reason + '，不可直接比较')
    if (broken) {
      await expect(panel.getByRole('button', { name: '确认仅在本页试算' })).toHaveCount(0)
      await expect(audit(page)).toContainText('至少 1 次')
      await expect(audit(page)).toContainText('回复中断')
    }
  }
})
