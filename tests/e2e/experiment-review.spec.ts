import type { Locator, Page } from '@playwright/test'
import { test, expect } from './fixtures'

test.use({ mockApi: false })

const api = '**/api/experiments/ask'
const button = (panel: Locator, name: string) => panel.getByRole('button', { name, exact: true })
const review = (panel: Locator) => panel.getByRole('region', { name: '实验对照' })
const library = '打开图书馆引用实验'

async function open(page: Page, question = library) {
  await page.goto('/ask/')
  await page.locator('#chat-input').fill(question)
  await page.getByRole('button', { name: '发送', exact: true }).click()
  const panel = page.getByRole('dialog')
  await expect(panel).toBeVisible()
  return panel
}

async function prepare(panel: Locator) {
  const hint = panel.getByText(/刚才的变化/)
  await expect(hint).toHaveCount(0)
  await button(panel, 'index').click()
  await expect(hint).toContainText('编号起点 1 → 0')
  await button(panel, 'K = 1').click()
  await expect(hint).toContainText('K 2 → 1')
  await expect(hint).not.toContainText('编号起点')
  await button(panel, '带着结果问').click()
  await expect(hint).toHaveCount(0)
}

async function submit(panel: Locator, text: string) {
  await panel.getByLabel('追问实验结果').fill(text)
  await button(panel, '确认发送').click()
}

test('只在确认后附上两次参数，原问题和本次短问之外没有历史、正文或结论', async ({ page }) => {
  const calls: unknown[] = []
  page.on('request', r => { if (r.url().endsWith('/api/experiments/ask')) calls.push(r.postDataJSON()) })
  const panel = await open(page)
  await prepare(panel)
  await expect(review(panel)).toContainText('K 2 → 1')
  await expect(review(panel)).toContainText('编号起点 0')
  await expect(review(panel)).toContainText('原问题 · ' + library)
  expect(calls).toHaveLength(0)
  await submit(panel, '为什么没了？')
  await expect(review(panel)).toContainText('周日原文仍在，候选只有编号 0。回答仍引用 [1]')
  await expect(review(panel)).toContainText('阿橘建议 · 编号起点 0 → 1')
  expect(calls).toEqual([{
    revision: 2, version: expect.any(String), originalQuestion: library, question: '为什么没了？',
    comparison: { id: 'library', before: { k: 2, zero: true, omit: false }, current: { k: 1, zero: true, omit: false } },
  }])
  await expect(button(panel, 'index')).toHaveAttribute('aria-pressed', 'true')
  const confirm = button(panel, '确认运行')
  await expect(confirm).toBeDisabled()
  await panel.getByLabel('预测结果').selectOption({ label: '引用支持回答' })
  await expect(button(panel, 'index')).toHaveAttribute('aria-pressed', 'true')
  await confirm.dblclick()
  await expect(panel).toContainText('预测正确')
  await expect(panel.getByRole('status')).toContainText('通过')
  await expect(button(panel, 'K = 1')).toHaveAttribute('aria-pressed', 'true')
  await expect(button(panel, 'index + 1')).toHaveAttribute('aria-pressed', 'true')
  await button(panel, '移除周日资料').click()
  await button(panel, '带着结果问').click()
  await submit(panel, '这次呢？')
  await expect(review(panel)).toContainText('候选中没有周日原文')
  await expect(review(panel)).toContainText('周日资料 移除 → 保留')
  await panel.getByLabel('预测结果').selectOption({ label: '找不到编号 1' })
  await confirm.click()
  await expect(panel).toContainText('预测与结果不同')
  await expect(panel).toContainText('实际结果 · 引用支持回答')
  await expect(panel.getByRole('status')).toContainText('通过')
  expect(calls).toHaveLength(2)
  await expect(page).toHaveURL('/ask/')
  await page.reload()
  await expect(page.getByRole('button', { name: /带我验证/ })).toBeVisible()
  await expect(panel).toHaveCount(0)
  const stored = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))
  expect(stored).not.toMatch(/为什么没了|这次呢|候选只有编号|预测正确|"zero":true/)
  await page.getByRole('button', { name: /带我验证/ }).click()
  await expect(button(panel, 'K = 2')).toHaveAttribute('aria-pressed', 'true')
  await expect(review(panel)).toHaveCount(0)
  expect(calls).toHaveLength(2)
})

test('与初始值比较时明确多项变化，取消、手动改回和复位都使旧方案失效', async ({ page }) => {
  const panel = await open(page)
  await prepare(panel)
  await button(panel, '与初始对比').click()
  await expect(review(panel)).toContainText('K 2 → 1，编号起点 1 → 0')
  await submit(panel, '是 K 造成的吗？')
  await expect(panel).toContainText('多项同时变化，不能单独归因')
  await button(panel, '取消建议').click()
  await expect(panel).toContainText('已取消建议')
  await expect(button(panel, '确认运行')).toHaveCount(0)
  await expect(button(panel, 'K = 1')).toHaveAttribute('aria-pressed', 'true')
  await button(panel, '查看本地解释').click()
  await panel.getByLabel('预测结果').selectOption({ label: '引用支持回答' })
  await button(panel, 'K = 2').click()
  await expect(panel).toContainText('建议已失效')
  await button(panel, 'K = 1').click()
  await expect(button(panel, '确认运行')).toHaveCount(0)
  await expect(button(panel, 'index')).toHaveAttribute('aria-pressed', 'true')
  await button(panel, '复位').click()
  await button(panel, '带着结果问').click()
  await expect(review(panel)).toContainText('参数相同')
})

test('Agent 保持 300 ms，用户先取消整项任务，再预测关闭取消后的结果', async ({ page }) => {
  const panel = await open(page, '打开 Agent 超时实验')
  await panel.getByRole('checkbox').check()
  await button(panel, '带着结果问').click()
  await expect(review(panel)).toContainText('TOOL_TIMEOUT · 300 ms · 允许继续')
  await expect(review(panel)).toContainText('cancelled · 100 ms · 不可继续')
  const request = page.waitForRequest(api)
  await submit(panel, '为什么提前停了？')
  expect((await request).postDataJSON().comparison).toEqual({ id: 'timeout', before: { cancel: false }, current: { cancel: true } })
  await expect(review(panel)).toContainText('100 ms 时用户先取消了整个任务，早于 300 ms')
  await expect(panel.getByRole('checkbox')).toBeChecked()
  await panel.getByLabel('预测结果').selectOption({ label: '允许继续' })
  await button(panel, '确认运行').click()
  await expect(panel).toContainText('预测正确')
  await expect(panel.getByRole('checkbox')).not.toBeChecked()
  await expect(panel.getByRole('status')).toContainText('TOOL_TIMEOUT · 300 ms')
})

test('直接打开的教学副本只在本地核对，与其他页面的问答隔离', async ({ page }) => {
  await open(page)
  const posts: string[] = []
  page.on('request', r => { if (r.method() === 'POST') posts.push(r.url()) })
  await page.goto('/posts/ai/full-context-or-retrieval/')
  await page.getByRole('button', { name: '图书馆 · 核对引用' }).click()
  const panel = page.getByRole('dialog')
  await button(panel, 'index').click()
  await button(panel, 'K = 1').click()
  await button(panel, '对比结果与本地讲解').click()
  await expect(panel).not.toContainText(library)
  await expect(button(panel, '确认发送')).toHaveCount(0)
  await button(panel, '查看本地解释').click()
  await expect(panel).toContainText('候选只有编号 0')
  await panel.getByLabel('预测结果').selectOption({ label: '引用支持回答' })
  await button(panel, '确认运行').click()
  await expect(panel).toContainText('预测正确')
  expect(posts).toEqual([])
})

test('等待时编辑、停止或离开，不接收迟到建议也不带入重新打开的实验', async ({ page }) => {
  const panel = await open(page)
  let release!: () => void
  const wait = new Promise<void>(resolve => { release = resolve })
  let finished = 0
  await page.route(api, async route => {
    const response = await route.fetch()
    await wait
    await route.fulfill({ response })
    finished++
  })
  await prepare(panel)
  await submit(panel, '编辑前')
  await button(panel, '停止追问').click()
  await expect(panel).toContainText('已停止追问')
  await submit(panel, '手动修改前')
  await button(panel, 'K = 2').click()
  await expect(panel).toContainText('建议已失效')
  await button(panel, '带着结果问').click()
  await submit(panel, '离开前')
  await expect(button(panel, '停止追问')).toBeVisible()
  await page.goto('/posts/')
  release()
  await expect.poll(() => finished).toBe(3)
  await page.goto('/ask/')
  await page.getByRole('button', { name: /带我验证/ }).click()
  await expect(panel).not.toContainText(/编辑前|手动修改前|离开前|确认运行/)
  await expect(button(panel, 'index + 1')).toHaveAttribute('aria-pressed', 'true')
})

test('服务端返回的旧版本、越界操作与伪造结果都不能进入确认', async ({ page }) => {
  const panel = await open(page)
  await prepare(panel)
  for (const patch of [{ revision: 999 }, { advice: { change: 'cancel', hint: 'wrong' } }, { current: '通过' }]) {
    await page.route(api, async route => {
      const response = await route.fetch()
      await route.fulfill({ response, json: { ...await response.json(), ...patch } })
    }, { times: 1 })
    await submit(panel, '为什么没了？')
    await expect(panel.getByRole('alert')).toHaveText('建议与当前实验不匹配，已忽略。')
    await expect(button(panel, '确认运行')).toHaveCount(0)
    await expect(button(panel, 'index')).toHaveAttribute('aria-pressed', 'true')
  }
})

test.describe('追问服务异常', () => {
  test.use({ expectedChatPath: '/api/experiments/ask', expectedChatStatus: 503 })
  test('追问服务暂不可用时，保留对照并允许读者在本地验证', async ({ page }) => {
    const panel = await open(page)
    await prepare(panel)
    let calls = 0
    await page.route(api, route => {
      calls++
      return route.fulfill({ status: 503 })
    })
    await submit(panel, '只在此处提问')
    await expect(panel.getByRole('alert')).toContainText('可以查看本地解释')
    await expect(review(panel)).toContainText('K 2 → 1')
    await button(panel, '查看本地解释').click()
    await expect(review(panel)).toContainText('本地建议 · 编号起点 0 → 1')
    await panel.getByLabel('预测结果').selectOption({ label: '引用支持回答' })
    await button(panel, '确认运行').click()
    await expect(panel).toContainText('预测正确')
    expect(calls).toBe(1)
  })
})

test('受控验证只改新副本，逐步确认、拒绝与复位都不影响正在看的结果', async ({ page }) => {
  const calls: string[] = []
  page.on('request', req => { if (req.url().endsWith('/api/experiments/ask')) calls.push(req.url()) })
  const panel = await open(page)
  await button(panel, 'index').click()
  await button(panel, '移除周日资料').click()
  await button(panel, '带着结果问').click()
  const lab = panel.getByRole('region', { name: '分步验证' })
  await button(lab, '让阿橘分步验证').click()
  await expect(lab).toContainText('恢复周日资料')
  await expect(lab).not.toContainText('第 1 步回执')
  await button(lab, '确认第 1 步').click()
  await expect(lab).toContainText('[1] 指向周六')
  await button(lab, '拒绝这一步').click()
  await expect(lab).toContainText('已拒绝')
  await expect(lab).not.toContainText('第 2 步回执')
  await button(lab, '清除回执').click()
  await button(lab, '让阿橘分步验证').click()
  await button(lab, '确认第 1 步').click()
  await button(lab, '确认第 2 步').click()
  await expect(lab).toContainText('原文已支持回答')
  await expect(lab).toContainText('[1] 周日 9:00–17:00')
  await expect(button(panel, '恢复周日资料')).toBeVisible()
  await expect(button(panel, 'index')).toHaveAttribute('aria-pressed', 'true')
  await button(panel, '复位').click()
  await expect(lab).toHaveCount(0)
  expect(calls).toEqual([])
})

test('编号不存在时先校正编号，手动变更使旧任务失效，单项问题一步停止', async ({ page }) => {
  const panel = await open(page)
  await button(panel, 'index').click()
  await button(panel, 'K = 1').click()
  await button(panel, '移除周日资料').click()
  await button(panel, '带着结果问').click()
  const lab = panel.getByRole('region', { name: '分步验证' })
  await button(lab, '让阿橘分步验证').click()
  await expect(lab).toContainText('改为从 1 编号')
  await button(lab, '确认第 1 步').click()
  await expect(lab).toContainText('恢复周日资料')
  await button(lab, '取消验证').click()
  await expect(lab).toContainText('已取消验证')
  await button(panel, 'index + 1').click()
  await expect(lab).toHaveCount(0)
  await button(panel, '带着结果问').click()
  await button(lab, '让阿橘分步验证').click()
  await button(lab, '确认第 1 步').click()
  await expect(lab).toContainText('原文已支持回答')
  await expect(button(lab, '确认第 2 步')).toHaveCount(0)
})

test('已有追问的模型建议只用作第一步，执行之前仍要确认，之后不再请求服务', async ({ page }) => {
  let calls = 0
  page.on('request', req => { if (req.url().endsWith('/api/experiments/ask')) calls++ })
  const panel = await open(page)
  await prepare(panel)
  await submit(panel, '为什么没了？')
  const lab = panel.getByRole('region', { name: '分步验证' })
  await button(lab, '用这条建议分步验证').click()
  await expect(lab).toContainText('已有模型建议')
  await expect(lab).not.toContainText('第 1 步回执')
  await button(lab, '确认第 1 步').click()
  await expect(lab).toContainText('原文已支持回答')
  await expect(button(panel, 'index')).toHaveAttribute('aria-pressed', 'true')
  expect(calls).toBe(1)
})
