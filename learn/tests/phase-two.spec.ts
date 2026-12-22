import { test, expect } from '@playwright/test'

test('按文档分别保留选段、代码和验收，重新打开同一文件不会覆盖修改', async ({ page }) => {
  await page.goto('/projects/?lesson=own')
  const input = page.locator('input[type=file]')
  const doc = async (name: string, text: string) =>
    input.setInputFiles({ name, mimeType: 'text/markdown', buffer: Buffer.from(text) })
  const cli = [
    '# 终端练习',
    '## 任务 A',
    '~~~js',
    '// example.mjs',
    "import {createInterface} from 'node:readline'",
    '~~~',
    '## 验收',
    '- [ ] 打印输入',
  ].join('\n')
  await doc('first.md', cli)
  const goal = page.getByLabel('实现目标与验收条件')
  const code = page.getByLabel('示例代码')
  await expect(code).toHaveValue(/readline/)
  await expect(page.getByLabel('运行环境')).toHaveValue('node')
  await expect(page.getByRole('button', { name: '运行预览' })).toHaveCount(0)
  await goal.fill('保留第一份目标')
  await code.fill('console.log(2)')
  const bundle = [
    '# 联调',
    '## 任务 A',
    '~~~tsx filename=app/page.tsx',
    'export default function Home(){}',
    '~~~',
    '## 任务 B',
    '~~~ts filename=app/api/task/route.ts',
    'export function GET(){}',
    '~~~',
    '## 复盘',
    '不选这节',
  ].join('\n')
  await doc('second.md', bundle)
  await expect(page.getByLabel('运行环境')).toHaveValue('next')
  await expect(page.getByLabel('包含 app/page.tsx')).toBeChecked()
  await page.getByLabel('包含 app/page.tsx').uncheck()
  await expect(code).toHaveValue(/GET/)
  await page.reload()
  await expect(page.getByLabel('包含 app/page.tsx')).not.toBeChecked()
  await page.getByText('查看所选章节与材料').click()
  await expect(page.locator('.studio-work details pre')).not.toContainText(/Home|不选这节/)
  await doc('first.md', cli)
  await expect(goal).toHaveValue('保留第一份目标')
  await expect(code).toHaveValue('console.log(2)')
  await doc('first.md', cli + '\n新版')
  await expect(code).toHaveValue(/readline/)
  await expect(page.getByLabel('切换文档草稿').locator('option')).toHaveCount(3)
  await doc('reading.md', '# 复盘\n## 第 1 步\n独立讲解并核对证据')
  await expect(page.getByLabel('运行环境')).toHaveValue('read')
  await expect(page.locator('.plan-reading')).toContainText('独立讲解')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('课程自定义资料可以在实作复用，切换示例和下载不携带私人内容', async ({ page }) => {
  await page.goto('/courses/grounded-answers/import/')
  await expect(page.locator('#root[data-ready]')).toBeAttached()
  const frame = page.locator('iframe[title="阿橘图书馆助手"]')
  await expect(frame).toBeVisible()
  const f = frame.contentFrame()
  const guide = '周日 9:00–16:30\n测试资料'
  await f.getByLabel('图书馆指南').fill(guide)
  await expect(f.getByRole('status')).toContainText('请重新导入')
  const importGuide = f.getByRole('button', { name: '导入指南' })
  await importGuide.scrollIntoViewIfNeeded()
  await expect(importGuide).toBeInViewport({ ratio: 0.9 })
  await importGuide.click()
  await expect(f.getByRole('status')).toContainText('已导入')
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('jay.learn.guide.session.v1'))).toBe(guide)
  await page.getByRole('link', { name: /下一节/ }).click()
  await expect(f.getByLabel('图书馆指南')).toHaveValue(guide)
  await page.getByRole('link', { name: '跟着本节做项目' }).click()
  const preview = page.frameLocator('iframe[title="我的项目预览"]')
  const run = () => page.getByRole('button', { name: '运行预览' }).click()
  await run()
  await expect(preview.getByLabel('图书馆指南')).toHaveValue(guide)
  await expect(page.getByLabel('网页代码')).not.toHaveValue(/16:30/)
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: '下载 HTML' }).click()
  const file = await pending
  const { readFile } = await import('node:fs/promises')
  expect(await readFile(await file.path(), 'utf8')).not.toContain('测试资料')
  await page.getByLabel('沿用本标签页的课程指南').uncheck()
  await run()
  await expect(preview.getByLabel('图书馆指南')).toHaveValue(/17:00/)
  await page.getByRole('link', { name: '回到课程' }).click()
  await expect(f.getByLabel('图书馆指南')).toHaveValue(guide)
})
