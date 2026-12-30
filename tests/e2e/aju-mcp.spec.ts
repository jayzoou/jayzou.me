import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { test, expect } from './fixtures'

test.use({ mockApi: false })

test('外部查询沿同一片段打开相册实验，stdio 客户端退出后仍可站内追问', async ({ page, request }) => {
  const query = '给阿橘点，只有芝麻涨'
  const { stdout } = await promisify(execFile)(process.execPath, ['scripts/aju-lookup.mjs', query], { timeout: 15000 })
  const [hit] = JSON.parse(stdout)
  const response = await request.get('/api/articles', { params: { q: query } })
  expect(response.ok()).toBeTruthy()
  const [web] = (await response.json()).articles
  expect(web).toMatchObject({ ...hit.reference, excerpt: hit.excerpt })
  expect(hit.url).toBe('https://jayzou.me/posts/js_core/#heading-23')
  const lab = new URL(hit.experiments[0].url)
  expect(lab.href).toBe('https://jayzou.me/posts/js_core/#like-album')
  await page.goto(lab.pathname + lab.hash)
  const album = page.getByRole('region', { name: '相册里的赞' })
  await expect(album).toBeInViewport()
  await album.getByRole('button', { name: '给阿橘点赞' }).click()
  await album.getByRole('button', { name: '打开芝麻的照片' }).click()
  await album.getByRole('button', { name: '让服务器回复' }).click()
  await expect(album.getByRole('button', { name: '打开芝麻的照片' })).toContainText('9')
  await page.goto('/ask/')
  await page.locator('#chat-input').fill(query)
  await page.getByRole('button', { name: '发送', exact: true }).click()
  await expect(page.getByRole('button', { name: /带我验证.*相册/ })).toBeVisible()
})
