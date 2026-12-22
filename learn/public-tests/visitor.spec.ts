import { expect, test } from '@playwright/test'
import { cp, writeFile, symlink, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { paths } from '../src/course'
import { exercises } from '../src/studio/foundationTasks'
import { audit, inspect } from '../publicAudit'

test('拒绝额外文件、链接、替换、缺页和敏感内容', async () => {
  const dir = test.info().outputPath('copy')
  await cp('../build/learn-public', dir, { recursive: true })
  const check = () => audit(dir, '../build/learn-public-render/expected.json')
  await expect(check()).resolves.toMatchObject({ pages: paths.length })
  const file = join(dir, 'assets/extra.js')
  await writeFile(file, 'extra')
  await expect(check()).rejects.toThrow('未授权')
  await unlink(file)
  await symlink('index.html', join(dir, 'copy'))
  await expect(check()).rejects.toThrow('未授权')
  await unlink(join(dir, 'copy'))
  await writeFile(join(dir, 'index.html'), 'changed')
  await expect(check()).rejects.toThrow('不符')
  await unlink(join(dir, 'index.html'))
  await expect(check()).rejects.toThrow('缺失')
  for (const text of ['workbench.sqlite', '/api/learning', '/Users/sample/files', 'sk-' + 'x'.repeat(24), 'test@example.org', '0'.repeat(8) + '-0000'.repeat(3) + '-' + '0'.repeat(12)])
    expect(() => inspect('example.js', text)).toThrow('需复核')
})

test.describe('公开版', () => {
  const errors: string[] = []
  test.beforeEach(async ({ context, baseURL }) => {
    errors.length = 0
    context.on('weberror', e => errors.push(e.error().message))
    context.on('console', e => { if (e.type() === 'error') errors.push(e.text()) })
    await context.route('**/*', async route => {
      const req = route.request()
      const url = new URL(req.url())
      if (url.origin !== baseURL || url.pathname.startsWith('/api/') || req.method() !== 'GET') {
        errors.push(url.pathname)
        return route.abort()
      }
      if (!req.isNavigationRequest()) return route.continue()
      const response = await route.fetch()
      const body = (await response.text()).replace('<head>', '<head><meta name="learn-mode" content="personal">')
      await route.fulfill({ response, body })
    })
  })
  test.afterEach(() => expect(errors).toEqual([]))

  test('所有静态入口可打开且不访问工作台', async ({ page }) => {
    test.setTimeout(90000)
    for (const path of paths) {
      expect((await page.goto(path))?.status()).toBe(200)
      await expect(page.locator('.visitor-note')).toBeVisible()
      await expect(page.locator('.mast .back')).toHaveAttribute('href', 'https://jayzou.me/')
      await expect(page.locator('a[href^="http://127."], .record-status')).toHaveCount(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(1)
    }
  })

  test('同名旧题、待提交稿和临时答案均不读写、不进入公开版备份', async ({ page }) => {
    await page.goto('/backup/')
    await page.evaluate(() => {
      localStorage.setItem('jay.practice.v1.day1-history', 'PRIVATE')
      localStorage.setItem('jay.pending.v1.test', 'PRIVATE')
      localStorage.setItem('jay.studio.v1.own', 'PRIVATE')
      sessionStorage.setItem('jay.draft.personal.test', 'PRIVATE')
    })
    const original = () => page.evaluate(() => [localStorage, sessionStorage].map(store =>
      Object.entries(store).filter(([k]) => !k.startsWith('public.v1.')).sort()))
    const before = await original()
    await page.goto('/practice/?plan=all')
    await expect(page.locator('.board-row')).toHaveCount(39)
    await page.getByRole('button', { name: '专项验证 27' }).click()
    await expect(page.locator('.board-row')).toHaveCount(27)
    await page.goto('/practice/?plan=S08')
    await expect(page.getByRole('alert')).toContainText('公开版不提供')
    await page.goto('/practice/?id=day1-history&mode=edit&chat=1')
    await page.getByLabel('我的答案').fill('visitor-answer')
    await page.getByRole('button', { name: '保存答案' }).click()
    await page.reload()
    await expect(page.getByLabel('我的答案')).toHaveValue('visitor-answer')
    await page.goto('/backup/')
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /导出 .* 条记录/ }).click()])
    const chunks: Buffer[] = []
    for await (const chunk of await file.createReadStream()) chunks.push(chunk)
    const buffer = Buffer.concat(chunks)
    expect(buffer.toString()).toContain('visitor-answer')
    expect(buffer.toString()).not.toContain('PRIVATE')
    await page.getByLabel('选择备份文件').setInputFiles({ name: 'copy.json', mimeType: 'application/json', buffer })
    await expect(page.getByRole('status')).toContainText('回读校验通过')
    expect(await original()).toEqual(before)
  })

  test('两页对同一题安排复习，旧版本拒写', async ({ page, context }) => {
    const other = await context.newPage()
    for (const tab of [page, other]) {
      await tab.goto('/practice/?plan=Day34')
      await tab.getByText('整理答案与排期').click()
      await expect(tab.getByLabel('复习计划')).toBeVisible()
    }
    await page.getByLabel('复习计划').selectOption('sprint')
    await page.getByRole('button', { name: '加入复习' }).click()
    await expect(page.locator('.answer-card')).toContainText('已加入复习')
    const stored = () => page.evaluate(() => localStorage.getItem('public.v1.jay.practice.v1.rag-score-boundary'))
    const before = await stored()
    expect(before).toBeTruthy()
    await other.getByRole('button', { name: '加入复习' }).click()
    await expect(other.locator('.answer-card')).toContainText('另一个窗口已更新')
    expect(await stored()).toBe(before)
  })

  test('沙箱对话、代码验证与跨窗口草稿保护', async ({ page, context }) => {
    await page.goto('/courses/reliable-chat/start/')
    const chat = page.frameLocator('iframe[title="阿橘面试教练"]')
    await chat.getByRole('button', { name: '发送', exact: true }).click()
    await expect(chat.locator('.assistant')).toContainText('我是阿橘')
    const item = exercises[0]
    const other = await context.newPage()
    for (const tab of [page, other]) {
      await tab.goto('/projects/?lesson=' + item.slug)
      await expect(tab.getByLabel(item.title, { exact: true })).toHaveValue(item.starter)
    }
    const code = page.getByLabel(item.title, { exact: true })
    await code.fill(item.solution)
    await page.getByRole('button', { name: '验证我的代码', exact: true }).click()
    await expect(page.locator('.rag-work [role=status]')).toContainText('11 / 11')
    await other.getByLabel(item.title, { exact: true }).fill('second draft')
    await expect(other.getByText('暂时无法保存，离开前请下载。')).toBeVisible()
    await page.reload()
    await expect(code).toHaveValue(item.solution)
  })
})
