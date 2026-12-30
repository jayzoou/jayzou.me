import { execFileSync } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { test, expect, type Page } from '@playwright/test'

let html: Buffer
test.beforeAll(() => {
  html = execFileSync(process.execPath, ['scripts/build-reader-study.mjs', '--stdout'])
})

test.beforeEach(async ({ page }, info) => {
  const path = info.outputPath('study.html')
  await writeFile(path, html)
  await page.goto(pathToFileURL(path).href)
  await expect(page.getByRole('heading', { name: '读者能独立解决问题吗？' })).toBeVisible()
})

const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
async function prepare(p: Page) {
  for (const field of ['构建编号', '模型组合编号', '复测轮次']) await p.getByLabel(field).fill('1')
  await p.getByLabel('阿橘生成').selectOption('关闭')
  await p.getByLabel('相关经验').selectOption('初次接触')
  await p.getByLabel('设备').selectOption('手机')
}

async function start(p: Page) {
  await p.getByLabel(/已同意匿名记录/).check()
  await button(p, '随机分组').click()
  await button(p, '出示主任务并计时').click()
}

test('离线主持表需要同意，收起原题后再迁移，评分只在最后可见，可匿名导出和续填', async ({ page, context }) => {
  const requests: string[] = []
  page.on('request', req => requests.push(req.url()))
  await button(page, '异步回包').click()
  await expect(page.getByRole('cell', { name: '待验证' })).toHaveCount(5)
  await prepare(page)
  await button(page, '随机分组').click()
  await expect(page.getByText(/主持人准备/)).toHaveCount(0)
  await start(page)
  await expect(page.getByText(/为什么赞加给了芝麻/)).toBeVisible()
  await expect(page.getByText(/两种写法最终|回调保留/)).toHaveCount(0)
  await button(page, '结束作答').click()
  await expect(page.getByText(/请关闭实验/)).toBeVisible()
  await button(page, '出示新题并计时').click()
  await expect(page.getByText(/两种写法最终/)).toBeVisible()
  await expect(page.getByText(/为什么赞加给了芝麻|回调保留/)).toHaveCount(0)
  await button(page, '结束作答').click()
  await expect(page.getByText(/回调保留/)).toHaveCount(0)
  await button(page, '主持人核对').click()
  await expect(page.getByText(/回调保留/)).toBeVisible()
  for (const mark of await page.getByRole('checkbox').all()) await mark.check()
  await page.getByLabel('主任务得到主持人提示').selectOption('有')
  await page.getByLabel('新题提示或查阅材料').selectOption('无')
  await page.getByLabel('首次卡点').selectOption('操作实验')
  await page.getByLabel('手动补充次数').fill('2')
  await button(page, '保存匿名记录').click()
  await expect(page.getByText(/操作实验 · 提示后完成/)).toBeVisible()
  const summary = page.getByRole('row').filter({ hasText: '1/1' })
  await expect(summary.getByRole('cell')).toHaveText(['1/1', '0/1', '1/1', '1/1', '0 / 0', /\d+ \/ —/, '2 / —', '—'])
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0])
  expect(requests).toEqual([])
  const download = page.waitForEvent('download')
  await button(page, '导出全部记录（1）').click()
  const data = await readFile(await (await download).path())
  expect(data.toString()).not.toMatch(/相册|回调|点击|翻到/)
  const second = await context.newPage()
  await second.goto(page.url())
  await second.getByLabel('导入匿名记录').setInputFiles({ name: 'batch.json', mimeType: 'application/json', buffer: data })
  await expect(second.getByText(/操作实验 · 提示后完成/)).toBeVisible()
  await expect(second.getByLabel('导入匿名记录')).toHaveCount(0)
  await button(second, '工程查证').click()
  await expect(second.getByRole('cell', { name: '待验证' })).toHaveCount(4)
  await expect(second.getByText(/操作实验 · 提示后完成/)).toHaveCount(0)
})

test('主任务超时仍可换题，新题退出留在分母，撤回同意不留记录', async ({ page }) => {
  await page.clock.install()
  await prepare(page)
  await start(page)
  await page.clock.fastForward(480_001)
  await button(page, '出示新题并计时').click()
  await button(page, '读者退出').click()
  await button(page, '主持人核对').click()
  await expect(page.getByText(/主任务超时 · 480 秒/)).toBeVisible()
  for (const mark of await page.getByRole('checkbox').all()) await expect(mark).toBeDisabled()
  await page.getByLabel('主任务得到主持人提示').selectOption('无')
  await page.getByLabel('新题提示或查阅材料').selectOption('无')
  await page.getByLabel('首次卡点').selectOption('找入口')
  await page.getByLabel('手动补充次数').fill('0')
  await button(page, '保存匿名记录').click()
  await expect(page.getByText(/找入口 · 主任务超时/)).toBeVisible()
  await expect(page.getByRole('cell', { name: '0/1', exact: true })).toHaveCount(4)
  await expect(page.getByRole('cell', { name: '1 / 1', exact: true })).toBeVisible()
  await page.getByLabel('相关经验').selectOption('有经验')
  await page.getByLabel('设备').selectOption('电脑')
  await start(page)
  page.once('dialog', d => d.accept())
  await button(page, '撤回同意，不保留记录').click()
  await expect(button(page, '导出全部记录（1）')).toBeVisible()
  await expect(page.getByRole('heading', { name: /电脑/ })).toHaveCount(0)
})

test('错误文件不回显，不覆盖空白状态，窄屏可操作三类任务', async ({ page }) => {
  await page.getByLabel('导入匿名记录').setInputFiles({
    name: 'wrong.json', mimeType: 'application/json', buffer: Buffer.from('{"text":"不要展示这段私人对话"}'),
  })
  await expect(page.getByRole('alert')).toContainText('未导入')
  await expect(page.getByText(/不要展示这段私人对话/)).toHaveCount(0)
  for (const name of ['异步回包', '工程查证', 'RAG 错引']) {
    await button(page, name).click()
    await expect(page.getByText(new RegExp(name + '.*待验证'))).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
})
