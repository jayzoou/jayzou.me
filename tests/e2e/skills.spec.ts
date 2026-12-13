import { readFileSync } from 'node:fs'
import { test, expect } from './fixtures'

test('the homepage opens the selected skill direction and the series link returns to the selection', async ({ page }) => {
  const manifest: Record<string, { file: string }> = JSON.parse(readFileSync('dist/.vite/manifest.json', 'utf8'))
  const graphChunk = `/${manifest['pages/skills/Index.mdx'].file}`
  const requests: string[] = []
  page.on('request', request => requests.push(new URL(request.url()).pathname))
  await page.goto('/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const preview = page.getByRole('navigation', { name: '技能图谱预览' })
  await expect(preview).toBeInViewport()
  await expect(page.getByRole('textbox', { name: '向 Jay 的助手提问' })).toBeInViewport()
  expect(requests).not.toContain(graphChunk)

  await preview.getByRole('link', { name: '前端', exact: true }).click()
  await expect(page).toHaveURL(/\/skills\/\?skill=frontend$/)
  await expect(page).toHaveTitle('技能图谱 · Jay Zou')
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://jayzou.me/skills/')
  const stage = page.getByRole('region', { name: '技能图谱画布' })
  await expect(stage.getByRole('button', { name: '前端', exact: true })).toHaveAttribute('aria-expanded', 'true')
  await expect(stage.getByRole('button', { name: '后端', exact: true })).toHaveAttribute('aria-expanded', 'false')
  expect(requests).toContain(graphChunk)
  await stage.getByRole('button', { name: 'Vue', exact: true }).click()
  await expect(page).toHaveURL(/\?skill=vue$/)
  const series = page.getByRole('link', { name: '查看系列 · Vue' })
  await series.click()
  await expect(page.getByRole('heading', { name: 'Vue', level: 1, exact: true })).toBeVisible()
  await page.goBack()
  await expect(stage.getByRole('button', { name: 'Vue', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await expect(series).toBeVisible()

  await page.getByRole('link', { name: 'Jay Zou 首页' }).click()
  await page.getByRole('button', { name: '介绍一下你的技术背景' }).click()
  await expect(preview).toHaveCount(0)
})

test('the complete graph supports moving, zooming, and a readable list', async ({ page, context, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/skills/?skill=algorithm')
  const stage = page.getByRole('region', { name: '技能图谱画布' })
  const center = stage.getByText('Jay Zou', { exact: true })
  const zoom = page.getByRole('button', { name: '放大图谱' })
  await expect(center).toBeInViewport()
  const original = await center.boundingBox()
  if (!original) throw new Error('The graph center should be visible')
  await zoom.click()
  await expect.poll(async () => (await center.boundingBox())?.width).toBeGreaterThan(original.width + 8)
  await page.getByRole('button', { name: '适应画布' }).click()
  await expect.poll(async () => (await center.boundingBox())?.width).toBeCloseTo(original.width, 0)

  if (isMobile) {
    await page.getByRole('button', { name: '触屏手势' }).tap()
    const area = await stage.boundingBox()
    if (!area) throw new Error('The touch canvas should be visible')
    const x = Math.round(area.x + area.width / 2)
    const y = Math.round(area.y + area.height * .4)
    const client = await context.newCDPSession(page)
    try {
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x - 28, y, id: 0 }, { x: x + 28, y, id: 1 }] })
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - 50, y, id: 0 }, { x: x + 50, y, id: 1 }] })
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await expect.poll(async () => (await center.boundingBox())?.width).toBeGreaterThan(original.width + 8)
    } finally {
      await client.detach()
    }
  } else {
    const node = stage.getByRole('button', { name: '算法', exact: true })
    const area = await node.boundingBox()
    if (!area) throw new Error('The open branch should be visible')
    await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2)
    await page.mouse.down()
    await page.mouse.move(area.x + area.width / 2 + 62, area.y + area.height / 2 + 15, { steps: 8 })
    await page.mouse.up()
    await expect.poll(async () => (await center.boundingBox())?.x).toBeGreaterThan(original.x + 42)
    await expect(node).toHaveAttribute('aria-expanded', 'true')
    const beforeKey = (await center.boundingBox())?.x ?? 0
    await stage.press('ArrowRight')
    await expect.poll(async () => (await center.boundingBox())?.x).toBeLessThan(beforeKey - 28)
    await page.keyboard.down('Control')
    await page.mouse.wheel(0, -120)
    await page.keyboard.up('Control')
    await expect.poll(async () => (await center.boundingBox())?.width).toBeGreaterThan(original.width + 8)
  }

  await page.getByRole('button', { name: '列表', exact: true }).click()
  await expect(stage).toHaveCount(0)
  await expect(page.getByRole('link', { name: '查看系列 · 算法' })).toHaveAttribute('href', '/posts/algorithm')
  await expect(page.getByRole('link', { name: '阅读文章 · 二分查找' })).toHaveAttribute('href', '/posts/algorithm/binary_search')
})
