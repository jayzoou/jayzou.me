import { test, expect, type Locator } from '@playwright/test'
import { learningLinks } from '../../shared/ai/learningLinks'
import { newStream, readDemo, receive, runRequest } from '../src/transferScenarios'
import { relation } from '../src/practice/links'

const press = (panel: Locator, name: string) => panel.getByRole('button', { name, exact: true }).click()

test('TS 和 Python 的状态、写入、清理分别对照，取消拦住迟到结果', async ({ page }) => {
  const ctl = new AbortController()
  const work = runRequest('成功返回', ctl.signal)
  ctl.abort()
  expect(await work).toMatchObject({ status: 'cancel', active: 0, writes: 0 })
  await page.goto(learningLinks.client.lesson + '#async-check')
  const panel = page.locator('#async-check')
  for (const [label, status, writes] of [['成功返回', 'ok', '1'], ['抛出异常', 'error', '0'],
    ['超时后迟到', 'timeout', '0'], ['取消后迟到', 'cancel', '0']]) {
    await press(panel, label)
    await press(panel, '运行 TypeScript 对照')
    await expect(panel).toContainText('TypeScript · ' + status + ' · 提交 ' + writes + ' · 活跃 0')
    await expect(panel).toContainText('三项一致')
    if (label.endsWith('迟到')) await expect(panel).toContainText('迟到结果已拦截 → 释放资源')
  }
  await press(panel, '重置样例')
  await expect(panel).not.toContainText('三项一致')
})

test('工具报错和节点取消有不同的原始表示，均不提交', async ({ page }) => {
  await page.goto(learningLinks.adapter.lesson + '#adapter-check')
  const panel = page.locator('#adapter-check')
  const result = panel.locator('[aria-live]')
  for (const [path, fault, cancel] of [
    ['SDK 直连', 'isError = true', 'CancelledError'], ['LangChain 适配器', 'ToolException', 'CancelledError'],
    ['LangGraph 节点', '节点内捕获 ToolException', 'NodeCancelledError'],
  ]) {
    await press(panel, path)
    await press(panel, '清单可读')
    await expect(result).toContainText('运行依赖 2，开发依赖 2')
    await expect(result).toContainText('业务提交 1 次 · 客户端已关闭')
    await press(panel, '清单解析失败')
    await expect(result).toContainText('Python · ' + fault)
    await expect(result).toContainText('INVALID_PACKAGE_JSON')
    await expect(result).toContainText('业务提交 0 次 · 客户端已关闭')
    await press(panel, '回执后取消')
    await expect(result).toContainText('Python · ' + cancel)
    await expect(result).toContainText('TypeScript · AbortError')
    await expect(result).toContainText('业务提交 0 次 · 客户端已关闭')
  }
})

test('FastAPI 切字节、截断、错误与取消，重试隔离旧片段', async ({ page }) => {
  const encode = (frame: string) => new TextEncoder().encode(frame)
  const prefix = 'event: delta\ndata: "客服"\n\n'
  for (const tail of ['event: done\ndata: "sample"', 'event: done\ndata: "unknown"\n\n', 'event: delta\ndata: bad\n\n']) {
    const run = readDemo(newStream(), [encode(prefix + tail)])
    expect(run.history).toHaveLength(0)
    expect(receive(run, 1, 'done').history).toHaveLength(0)
  }
  await page.goto(learningLinks.terminal.lesson + '#recovery-check')
  const panel = page.locator('#recovery-check')
  const result = panel.locator('[aria-live]')
  const requests: string[] = []
  page.on('request', req => requests.push(req.url()))
  for (const [action, state] of [['缺 done 断开', '缺少完成事件'], ['收到 error', '流内错误'], ['中途取消', '已取消']]) {
    await press(panel, '重置样例')
    await press(panel, action)
    await press(panel, '接收当前样本')
    await expect(result).toContainText(state)
    await expect(result).toContainText('完整历史 0 条')
    await press(panel, '新编号重试完整流')
    await press(panel, '投递 A1 迟到事件')
    await expect(result).toContainText('完整历史 1 条 · 隔离片段 1 条 · 拒收 2 个事件')
    await expect(result.locator('details p')).toHaveText('A2 · 第一段到达。等一下，第二段也来了。最后收到完成事件。')
    await expect(panel.getByText('新编号重试完整流')).toBeDisabled()
  }
  expect(requests).toEqual([])
})

test('A → B → A 和列表重排不能恢复旧代写入权限，原有自评不变', async ({ page }) => {
  await page.goto(learningLinks.generation.lesson)
  await press(page.locator('article'), '核对要点')
  await press(page.locator('article'), '卡住')
  const panel = page.locator('#generation-check')
  const trace = panel.locator('[aria-live]')
  await press(panel, '接收当前样本')
  await press(panel, '切到会话 B')
  await press(panel, '完整接收')
  await press(panel, '接收当前样本')
  await expect(trace).toContainText('完整历史 1 条')
  await press(panel, '切到会话 A')
  await press(panel, '交换显示顺序')
  await expect(trace.locator('li').first()).toContainText('A1')
  await press(panel, '投递 A1 迟到事件')
  await expect(trace).toContainText('当前 A3 · 等待新片段')
  await expect(trace).toContainText('完整历史 0 条')
  await expect(trace).not.toContainText('旧回复')
  await press(panel, '接收当前样本')
  await expect(trace.locator('details p')).toHaveCount(1)
  await expect(trace.locator('details p')).toContainText('A3')
  await press(panel, '重置样例')
  await expect(page.locator('.transfer-study [role=status]')).toContainText('卡住')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('共享流实作保留三道独立题，尊重改绑与明确清空', async ({ page }) => {
  await page.goto('/projects/?lesson=transfer-stream')
  for (const row of [learningLinks.terminal, learningLinks.generation, learningLinks.latency]) {
    const q = { id: 'mine', contentId: row.question }
    await expect(page.locator('a[href*="id=' + row.question + '&mode=blind"]').first()).toBeVisible()
    expect(relation(q).effective?.path).toBe(row.lesson)
    expect(relation({ ...q, customUnit: true, unit: '' }).effective).toBeUndefined()
    expect(relation({ ...q, customUnit: true, unit: 'search' }).effective?.lesson.id).toBe('search')
  }
})
