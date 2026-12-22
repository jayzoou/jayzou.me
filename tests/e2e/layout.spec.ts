import { readFileSync } from 'node:fs'
import { expect, test } from './fixtures'

test('static styles keep the welcome area and reading column in place as scripts load', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const [path, selector] of [
    ['/', '#featured-title'],
    ['/posts/', 'main h1'],
    ['/posts/?view=list', '.index-directory li:first-child .article-row'],
    ['/ask/', '#chat-input'],
    ['/projects/', 'main h1'],
    ['/skills/', 'aside[aria-label="技能详情"] a[href="/posts/ai/agent-loop-guardrails-mcp/#lab-guard"]'],
    ['/posts/algorithm/', 'main h1'],
    ['/posts/frontend/react-for-vue/', 'main h1'],
    ['/posts/ai/rag-knowledge-base/', 'main h1'],
  ]) {
    let release: () => void = () => {}
    const gate = new Promise<void>(resolve => { release = resolve })
    const scripts = /\/assets\/.*\.js$/
    await page.route(scripts, async route => {
      await gate
      await route.continue()
    })
    const target = page.locator(selector)
    const bounds = () => target.evaluate(element => {
      const { x, y, width, height } = element.getBoundingClientRect()
      return [x, y, width, height].map(Math.round)
    })
    let before: number[]
    try {
      await page.goto(path, { waitUntil: 'commit' })
      await expect(target).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      await expect(page.locator('#root')).not.toHaveAttribute('data-hydrated', 'true')
      before = await bounds()
    } finally {
      release()
      await page.unroute(scripts)
    }
    await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
    await expect.poll(bounds, { message: path }).toEqual(before)
  }
})

test('navigation stays on one line and touch controls are reachable on a narrow phone', async ({ page, isMobile }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  for (const path of ['/', '/posts/', '/ask/', '/skills/', '/posts/frontend/', '/posts/frontend/react-for-vue/']) {
    await page.goto(path)
    await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
    const header = page.locator('.site-header')
    const brand = await header.getByRole('link', { name: 'Jay Zou 首页' }).boundingBox()
    const nav = await header.getByRole('navigation').boundingBox()
    if (!brand || !nav) throw new Error('Missing site navigation')
    expect(brand.x + brand.width).toBeLessThanOrEqual(nav.x)
    expect(brand.y + brand.height / 2).toBeCloseTo(nav.y + nav.height / 2, 0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    if (path === '/skills/' && isMobile) {
      await page.getByRole('button', { name: '图谱', exact: true }).click()
      const toolbar = page.getByRole('group', { name: '画布操作' })
      const buttons = toolbar.getByRole('button')
      await expect(buttons).toHaveCount(4)
      const targets = await buttons.evaluateAll(elements => elements.map(element => {
        const { y, width, height } = element.getBoundingClientRect()
        return { y, width, height }
      }))
      expect(new Set(targets.map(target => target.y)).size).toBe(1)
      for (const target of targets) expect(Math.min(target.width, target.height)).toBeGreaterThanOrEqual(44)
    }
  }
  if (!isMobile) return
  const chapter = page.locator('#heading-1')
  const tools = chapter.getByRole('button', { name: '章节操作' })
  await expect(tools).toHaveCSS('width', '44px')
  await tools.click()
  for (const name of ['复制章节链接', '带着这一节问阿橘']) {
    const action = chapter.getByRole('button', { name })
    await expect(action).toBeVisible()
    const box = await action.boundingBox()
    expect(box?.height).toBeGreaterThanOrEqual(44)
    expect(box?.width).toBeGreaterThanOrEqual(44)
  }
  await page.keyboard.press('Escape')
  await expect(tools).toBeFocused()
  await expect(chapter.getByRole('button', { name: '复制章节链接' })).toBeHidden()
})

test('手机放大文字时保留导航触控面积和完整的项目入口', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/projects/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const nav = page.getByRole('navigation', { name: '主导航' })
  for (const size of ['125%', '150%']) {
    await page.evaluate(value => { document.documentElement.style.fontSize = value }, size)
    const targets = await nav.locator('.site-nav-links > a, summary').evaluateAll(elements => elements.map(item => {
      const { top, right, width, height } = item.getBoundingClientRect()
      return { top, right, width, height }
    }))
    expect(targets).toHaveLength(5)
    if (size === '125%') expect(new Set(targets.map(target => target.top)).size).toBe(1)
    for (const { right, width, height } of targets) {
      expect(right).toBeLessThanOrEqual(320)
      expect(Math.min(width, height)).toBeGreaterThanOrEqual(44)
    }
    await nav.getByText('更多', { exact: true }).click()
    await expect(nav.getByRole('button', { name: '本站幕后' })).toBeInViewport({ ratio: 1 })
    await nav.getByText('更多', { exact: true }).click()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  }
})

test('clearing a filter restores results and keeps the search field ready', async ({ page }) => {
  for (const path of ['/posts/frontend/', '/posts/ai-basics/']) {
    await page.goto(path)
    await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
    const input = page.getByRole('searchbox')
    await input.click({ position: { x: 16, y: 22 } })
    await expect(input).toBeFocused()
    await input.fill('不存在的文章')
    await expect(page.getByText('没有匹配的文章，试试其他关键词。')).toBeVisible()
    await page.getByRole('button', { name: '清除筛选' }).click()
    await expect(input).toBeFocused()
    await expect(input).toHaveValue('')
    await expect(page.getByText('没有匹配的文章，试试其他关键词。')).toHaveCount(0)
    expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(path)
  }
})

test('keyboard readers can skip the header and reach every category without sideways scrolling', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/posts/frontend/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: '跳到正文' })
  await expect(skip).toBeFocused()
  await expect(skip).toBeInViewport()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('main')).toBeFocused()
  await expect(page).toHaveURL(/\/posts\/frontend\/$/)
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: '技术文章' })).toBeFocused()
  const categories = page.getByRole('navigation', { name: '文章分类' }).getByRole('link')
  await expect(categories).toHaveCount(3)
  for (const link of await categories.all()) {
    await expect(link).toBeInViewport({ ratio: 1 })
    expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44)
  }
})

test('only published articles need the reader, and formula styles follow math across routes', async ({ page }) => {
  const manifest: Record<string, { file: string }> = JSON.parse(readFileSync('dist/.vite/pages.json', 'utf8'))
  const reader = '/' + manifest['src/component/ArticleLayout.tsx'].file
  const resources: string[] = []
  page.on('request', req => resources.push(new URL(req.url()).pathname))
  const home = await page.goto('/')
  if (!home) throw new Error('Missing home page response')
  // After hydration Vite also adds preloads for shared dependencies.
  const preloads = await page.evaluate(html => {
    const head = new DOMParser().parseFromString(html, 'text/html').head
    return Array.from(head.querySelectorAll('link[rel="modulepreload"]'), link => link.getAttribute('href'))
  }, await home.text())
  expect(preloads).toEqual(['/' + manifest['src/main.tsx'].file, '/' + manifest['pages/Index.mdx'].file])
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  expect(resources).not.toContain(reader)
  expect(resources.some(url => /\/katex-.*\.css$/.test(url))).toBe(false)
  await page.locator('header').getByRole('link', { name: '项目', exact: true }).click()
  await page.getByRole('link', { name: '遍历 DOM' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('同一棵树')
  await expect(page.locator('main .katex-mathml').first()).toHaveCSS('position', 'absolute')
  expect(resources.filter(url => url === reader)).toHaveLength(1)
  expect(resources.filter(url => /\/katex-.*\.css$/.test(url))).toHaveLength(1)
  await page.goto('/posts/algorithm/binary_search/')
  await expect(page.locator('head link[rel="modulepreload"][href="' + reader + '"]')).toHaveCount(1)
  await expect(page.locator('main .katex-mathml').first()).toHaveCSS('position', 'absolute')
  await page.goto('/posts/js_core/')
  await expect(page.locator('head link[rel="stylesheet"][href*="/katex-"]')).toHaveCount(0)
})

test('switching to wide navigation dismisses the mobile menu until explicitly reopened', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/projects/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const menu = page.locator('header details')
  const trigger = menu.locator('summary')
  await trigger.click()
  await expect(menu.getByRole('link', { name: 'GitHub' })).toBeInViewport()
  await page.setViewportSize({ width: 844, height: 390 })
  await expect(menu).toHaveJSProperty('open', false)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(menu.getByRole('link', { name: 'GitHub' })).toBeHidden()
  await trigger.press('Enter')
  await page.keyboard.press('Tab')
  await expect(menu.getByRole('button', { name: '本站幕后' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  await expect(menu).toHaveJSProperty('open', false)
})

test.describe('static reading', () => {
  test.use({ javaScriptEnabled: false })
  test('an article and its reading styles are available without JavaScript', async ({ page }) => {
    const response = await page.goto('/posts/algorithm/tree/')
    expect(response?.status()).toBe(200)
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
    await expect(page.locator('main h1')).toContainText('同一棵树')
    await expect(page.locator('main .katex-mathml').first()).toHaveCSS('position', 'absolute')
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://jayzou.me/posts/algorithm/tree/')
    await expect(page.locator('#root')).not.toHaveAttribute('data-hydrated', 'true')
  })
})

test('四个栏目标题起点和字号一致，文章切换视图时保持位置', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 640 })
  const measure = () => page.locator('main h1').first().evaluate(element => {
    const { x, y } = element.getBoundingClientRect()
    return [Math.round(x), Math.round(y), getComputedStyle(element).fontSize]
  })
  await page.goto('/posts/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const expected = await measure()
  await page.getByRole('button', { name: /^全部 \d+ 篇$/ }).click()
  expect(await measure()).toEqual(expected)
  for (const path of ['/projects/', '/skills/', '/uses/']) {
    await page.goto(path)
    await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
    expect(await measure()).toEqual(expected)
  }
})
