import { readFileSync } from 'node:fs'
import { expect, test } from './fixtures'

test('the Codex article shows the original answers and distinguishes independent votes from copies', async ({ page }) => {
  await page.goto('/posts/?category=ai-basics&q=锚定效应')
  await page.getByRole('link', { name: /^我试着晚一点告诉 Codex 我的猜测/ }).click()
  await expect(page).toHaveURL('/posts/ai/codex-independent-judgment/')
  await page.getByText('展开这两次的提问和 Codex 原答').click()
  await expect(page.getByText('直觉为 70% · 回答 #64')).toBeVisible()

  const panel = page.getByRole('region', { name: '12 张票的独立性实验' })
  const result = panel.locator('output')
  await expect(result).toContainText('27.3%')
  await panel.getByRole('button', { name: '3 组' }).click()
  await expect(result).toContainText('选 B')
  await expect(result).toContainText('45.8%')
  await panel.getByRole('slider').press('ArrowRight')
  await expect(result).toContainText('选 A')
  await expect(result).toContainText('55.9%')
  await panel.getByRole('button', { name: '12 组' }).click()
  await expect(result).toContainText('97.0%')
  await page.reload()
  await expect(result).toContainText('27.3%')
  await expect(page.locator('main details').filter({ hasText: '复制这次新增的一条约定' }).locator('pre code')).toContainText('根据实际目标和证据')
})

test('readers can take the prompts, the single rule or the complete agreement without reading the experiments', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: async (text: string) => { document.documentElement.dataset.copied = text },
    } })
  })
  await page.goto('/posts/ai/codex-independent-judgment/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const materials = page.locator('main details').filter({ has: page.locator('pre code') })
  await expect(materials).toHaveCount(3)
  for (const item of await materials.all()) {
    await item.locator('summary').click()
    for (const block of await item.locator('.code-block').all()) {
      await block.getByRole('button', { name: '复制代码' }).click()
      const text = await block.locator('code').innerText()
      await expect(page.locator('html')).toHaveAttribute('data-copied', text.trimEnd())
    }
  }
  const downloadReady = page.waitForEvent('download')
  await page.getByRole('link', { name: '下载完整 AGENTS.md' }).click()
  const download = await downloadReady
  expect(download.suggestedFilename()).toBe('AGENTS.md')
  const contents = readFileSync(await download.path(), 'utf8')
  expect(contents).toContain('# 全局工作约定')
  expect(contents).toContain('## 沟通与协作')
  expect(contents.trimEnd()).toBe(await page.locator('html').getAttribute('data-copied'))
  expect(contents).toContain((await materials.nth(1).locator('code').innerText()).trim())
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(await page.evaluate(() => innerWidth))
})
