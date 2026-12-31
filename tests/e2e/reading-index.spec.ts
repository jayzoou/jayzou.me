import { readFileSync } from 'node:fs'
import { latestArticles } from '../../src/content/catalog'
import { expect, test } from './fixtures'

const habitsTitle = '如果 AI 再聪明十倍，我还会这样用它吗？'
const frontendTitles = [
  '模型已经把文字发来了，为什么聊天框还在卡？',
  '同时发出 100 个请求，怎样保证最多只有 3 个在执行？',
  '新版本已经上线，为什么旧页面突然打不开了？',
  '我让博客少下载了 27 KB，点开一个按钮后，只剩 39 B',
]

test('exploring a shared method crosses categories and searching it finds the same stories', async ({ page }) => {
  await page.goto('/posts/?topic=unknown')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const space = page.getByRole('region', { name: '话题空间' })
  await expect(space.getByRole('heading', { name: 'AI 编程', exact: true })).toBeVisible()
  const browse = space.getByRole('button', { name: '全部话题' })
  await browse.click()
  const method = space.getByRole('group', { name: '研究与实践' }).getByRole('button', { name: /^对照实验/ })
  await method.press('Enter')
  await expect(page).toHaveURL('/posts/?topic=experiment')
  await expect(space.getByRole('list').getByRole('heading')).toHaveText([
    '上下文越长，第一段回答就来得越晚吗？', ...frontendTitles, 'React 怎样让输入框先响应，再慢慢更新列表？', '按钮已经出现在屏幕上了，为什么点了还要等？', '我已经写了 await，为什么页面还是卡住了？', '聊天里的星号，为什么过一会儿才变成粗体？', '跟 AI 说话，有必要这么小心吗？',
    habitsTitle, '猫门认的是阿橘，还是坐垫？', '资料能全部放进上下文，还需要检索吗？', '浏览器缓存省掉了哪一步？',
    '我和 Codex 追查消失的 2 px', '我试着晚一点告诉 Codex 我的猜测',
    '「鱼」在两层注意力里绕了个弯', '换个语序，阿橘就多调了一次模型',
  ])
  await expect(browse).toBeFocused()
  await expect(space.getByRole('button', { name: '取消固定' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL('/posts/')
  await expect(browse).toBeFocused()
  await page.getByRole('searchbox').fill('对照实验')
  await expect(page.getByRole('button', { name: `全部 ${latestArticles.length} 篇`, exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('main .article-row')).toHaveCount(18)
  await expect(page.getByRole('link', { name: /^浏览器缓存省掉/ })).toBeVisible()
  await page.getByRole('button', { name: '话题空间', exact: true }).click()
  await expect(page.getByRole('searchbox')).toHaveValue('')
  await expect(space).toBeVisible()
})

test('a blend ranks by contribution and switching to the intersection keeps only shared articles', async ({ page, isMobile }) => {
  await page.goto('/posts/?topic=evidence&topic=tools&mix=0')
  const slider = page.getByRole('slider', { name: /核对证据与工具调用/ })
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const results = page.getByRole('region', { name: '话题空间' }).getByRole('list')
  await expect(results.getByRole('heading').first()).toHaveText(/Codex/)
  if (isMobile) await slider.tap()
  else await slider.click()
  await expect(page).toHaveURL('/posts/?topic=evidence&topic=tools&mix=50')
  await expect(results.getByRole('heading')).toHaveText([/AI Agent/, /Codex/, /资料能全部/])
  await page.getByText('为什么相关？').click()
  await expect(page.getByText(/AI Agent.*1 × 50% [+] 2 × 50% = 1.5/)).toBeVisible()
  await slider.press('ArrowRight')
  await expect(slider).toHaveAttribute('aria-valuetext', '核对证据 49%，工具调用 51%')
  await expect(results.getByRole('heading')).toHaveText([/AI Agent/, /AI 写完代码/, /Codex/])
  await slider.press('End')
  await expect(results.getByRole('heading')).toHaveText([/AI Agent/, /AI 写完代码/, /通用 Agent/])
  await slider.press('Home')
  await expect(results.getByRole('heading')).toHaveText([/Codex/, /资料能全部/, /RAG/])
  await slider.press('ArrowRight')
  await page.reload()
  await expect(slider).toHaveValue('1')
  await page.getByRole('button', { name: /只看交集/ }).click()
  await expect(page).toHaveURL('/posts/?topic=evidence&topic=tools')
  await expect(results.getByRole('heading')).toHaveText([/AI Agent/])
  await page.getByRole('button', { name: `全部 ${latestArticles.length} 篇`, exact: true }).click()
  await expect(page.locator('main .article-row')).toHaveCount(latestArticles.length)
  await page.getByRole('button', { name: '话题空间' }).click()
  await expect(results.getByRole('heading')).toHaveText([/AI Agent/])
})

test('每个话题列出全部文章，旧称可以搜索但不成为地图入口', async ({ page }) => {
  await page.goto('/posts/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const space = page.getByRole('region', { name: '话题空间' })
  const field = space.getByRole('group', { name: '文章话题' })
  const results = space.getByRole('list')
  const labels = await field.getByRole('button').allTextContents()
  expect(labels).toEqual([...new Set(labels)])
  for (const old of ['猫门', '星号', '订单', '首段', '对照实验', '核对证据']) expect(labels).not.toContain(old)
  for (const [name, id, count] of [['Codex', 'codex', 6], ['RAG', 'rag', 3], ['AI 编程', 'coding', 6]] as const) {
    const button = field.getByRole('button', { name: name + '，' + count + ' 篇' })
    await button.press('Enter')
    await expect(page).toHaveURL('/posts/?topic=' + id)
    await expect(results.getByRole('link')).toHaveCount(count)
    await expect(field.locator('svg g').first()).toBeAttached()
    await page.getByRole('button', { name: '取消固定' }).press('Enter')
    await expect(button).toBeFocused()
  }
  await field.getByRole('button', { name: /^英语长句/ }).click()
  await expect(results.getByRole('heading')).toHaveText([/英语长句/])
  await expect(space.getByRole('link', { name: /相关作品.*句间/ })).toBeVisible()
  for (const [word, slug] of [['猫门', 'ai/how-ai-learns'], ['星号', 'frontend/streaming-markdown'],
    ['订单', 'ai/codex-order-lab'], ['首段', 'ai/context-first-text'], ['夸奖', 'ai/talking-to-ai']]) {
    await page.getByRole('searchbox').fill(word)
    await expect(page.locator('main .article-row[href="/posts/' + slug + '/"]')).toBeVisible()
  }
})

test('从话题到文章推荐，只使用技术共同点，返回和刷新保留选择', async ({ page }) => {
  await page.goto('/posts/?topic=training')
  const results = page.getByRole('region', { name: '话题空间' }).getByRole('list')
  await results.getByRole('button', { name: /查看相关文章 · 猫门/ }).click()
  await expect(page).toHaveURL('/posts/?near=ai%2Fhow-ai-learns')
  await expect(results.getByRole('heading')).toHaveText([/猫门/, /注意力/, /AI 写完代码/])
  const neighbor = results.getByRole('link', { name: /注意力/ })
  await expect(neighbor).toContainText('同样涉及模型训练')
  const selection = page.url()
  await neighbor.click()
  await page.getByRole('link', { name: /返回话题空间/ }).first().click()
  await expect(page).toHaveURL(selection)
  await expect(neighbor).toBeFocused()
  await page.reload()
  await expect(results.getByRole('heading')).toHaveText([/猫门/, /注意力/, /AI 写完代码/])
  await page.goto('/posts/?near=frontend%2Fstreaming-markdown')
  await expect(results.getByRole('heading')).toHaveText([/星号/, /模型已经把文字发来了/, /同时发出 100 个请求/])
  await page.goto('/posts/?near=english%2Fgrammar')
  await expect(results.getByRole('heading')).toHaveText([/英语长句/])
  await expect(page.getByText('暂无推荐', { exact: true })).toBeVisible()
})

test('从全部文章和文末找到配套实操，并可沿共同话题继续筛选', async ({ page }) => {
  await page.goto('/posts/?view=list')
  await page.getByRole('button', { name: /查看相关文章 · 从传统前端开发/ }).click()
  await expect(page).toHaveURL('/posts/?near=ai%2Fai-fullstack-workflow')
  const results = page.getByRole('region', { name: '话题空间' }).getByRole('list')
  await expect(results.getByRole('heading').nth(1)).toHaveText(/我用 Codex 做了一个订单系统/)
  await page.getByRole('button', { name: /看全栈开发/ }).click()
  await expect(page).toHaveURL('/posts/?topic=fullstack')
  await expect(results.getByRole('link')).toHaveCount(2)
  await results.getByRole('link').first().click()
  const footer = page.getByRole('navigation', { name: '继续阅读' })
  await expect(footer.locator('a[href="/posts/ai/codex-order-lab/"]')).toHaveCount(1)
  await footer.getByRole('link', { name: /下一篇.*订单系统/ }).click()
  await expect(page).toHaveURL('/posts/ai/codex-order-lab/')
})

test('sliding towards training updates live and a vertical swipe scrolls past the map', async ({ page, isMobile }) => {
  await page.setViewportSize({ width: isMobile ? 320 : 1280, height: 640 })
  await page.goto('/posts/?topic=experiment&topic=training&mix=0')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const slider = page.getByRole('slider', { name: /对照实验与模型训练/ })
  const box = await slider.boundingBox()
  if (!box) throw new Error('Missing training slider')
  const x = box.x + 7
  const y = box.y + box.height / 2
  const session = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  if (isMobile) {
    await touch('touchStart', x, y)
    for (let i = 1; i <= 8; i++) await touch('touchMove', x + box.width * i / 10, y)
  } else {
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + box.width * .8, y, { steps: 8 })
  }
  await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(70)
  await expect(page.getByRole('heading', { name: '对照实验 ↔ 模型训练' })).toBeVisible()
  if (isMobile) await touch('touchEnd', 0, 0)
  else await page.mouse.up()
  await expect(page).toHaveURL(/topic=experiment&topic=training&mix=/)
  const selection = page.url()
  await expect(page.getByRole('list', { name: /模型训练相关文章/ }).getByRole('heading')).toHaveText([/猫门/, /注意力/, /AI 写完代码/])
  if (isMobile) {
    await touch('touchStart', x + 25, y)
    for (let i = 1; i <= 6; i++) await touch('touchMove', x + 25, y - i * 22)
    await touch('touchEnd', 0, 0)
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0)
    await expect(page).toHaveURL(selection)
  }
  await session.detach()
})

test('the space between topics previews on hover and pins on tap', async ({ page, isMobile }) => {
  await page.goto('/posts/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const field = page.getByRole('group', { name: '文章话题' })
  const fullstack = field.getByRole('button', { name: /^全栈开发，/ })
  const coding = field.getByRole('button', { name: /^AI 编程/ })
  const before = await fullstack.boundingBox()
  const other = await coding.boundingBox()
  if (!before || !other) throw Error('Missing topic controls')
  const x = (before.x + before.width / 2 + other.x + other.width / 2) / 2
  const y = (before.y + before.height / 2 + other.y + other.height / 2) / 2
  if (isMobile) await page.touchscreen.tap(x, y)
  else await page.mouse.move(x, y)
  await expect(page.getByRole('heading', { name: '全栈开发 × AI 编程' })).toBeVisible()
  if (isMobile) {
    await expect(page).toHaveURL('/posts/?topic=fullstack&topic=coding')
    await page.getByRole('button', { name: '调整组合' }).tap()
    await page.getByRole('button', { name: '只看全栈开发' }).tap()
    await expect(page).toHaveURL('/posts/?topic=fullstack')
    await expect(page.getByRole('list', { name: '全栈开发相关文章' }).getByRole('heading')).toHaveText([/^从传统前端开发/, /^我用 Codex 做了一个订单系统/])
    return
  }
  await expect(page).toHaveURL('/posts/')
  await field.getByRole('button', { name: /^工具调用/ }).hover()
  await expect(page.getByRole('heading', { name: '工具调用' })).toBeVisible()
  expect(await fullstack.boundingBox()).toEqual(before)
  await page.getByRole('link', { name: /^AI 写完代码/ }).click()
  await expect(page).toHaveURL('/posts/ai/how-ai-follows-instructions/')
  await page.goBack()
  await expect(page.getByRole('heading', { name: '工具调用' })).toBeVisible()
  await page.getByRole('button', { name: '固定话题', exact: true }).click()
  await fullstack.hover()
  await expect(page.getByRole('button', { name: '取消固定' })).toBeVisible()
  await expect(page.getByRole('list', { name: '工具调用相关文章' })).toBeVisible()
  await expect(page).toHaveURL('/posts/?topic=tools')
})

test('topic targets fit the narrowest phone and motion controls honour system settings', async ({ page, isMobile }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/posts/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const field = page.getByRole('group', { name: '文章话题' })
  const bounds = await field.boundingBox()
  if (!bounds) throw Error('Missing topic field')
  const buttons = field.getByRole('button')
  const targets = await buttons.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()))
  expect(targets).toHaveLength(12)
  for (const name of ['Codex', '全栈开发', 'AI Agent', '流式渲染']) {
    await expect(field.getByRole('button', { name: new RegExp('^' + name + '，') })).toBeVisible()
  }
  for (const [i, box] of targets.entries()) {
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
    expect(box.left).toBeGreaterThanOrEqual(bounds.x)
    expect(box.right).toBeLessThanOrEqual(bounds.x + bounds.width)
    for (const other of targets.slice(i + 1)) {
      expect(box.right <= other.left || box.left >= other.right || box.bottom <= other.top || box.top >= other.bottom).toBe(true)
    }
  }
  const stop = page.getByRole('button', { name: '暂停空间动画' })
  await expect(stop).toBeHidden()
  const training = buttons.filter({ hasText: '模型训练' })
  if (isMobile) await training.tap()
  else await training.click()
  await expect(page.getByRole('list', { name: '模型训练相关文章' }).getByRole('link').first()).toBeInViewport()
  const combine = page.getByRole('button', { name: '组合话题' })
  await expect(combine).toHaveAttribute('aria-expanded', 'false')
  await combine.click()
  await expect(page.getByRole('button', { name: '收起', exact: true })).toHaveAttribute('aria-expanded', 'true')
  await page.getByRole('button', { name: '按方法' }).click()
  await page.getByRole('button', { name: '同时看模型训练和对照实验' }).click()
  await expect(page.getByRole('button', { name: '调整组合' })).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByRole('list', { name: '模型训练 × 对照实验相关文章' }).getByRole('link')).toHaveCount(2)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await stop.click()
  await page.getByRole('button', { name: '播放空间动画' }).click()
  await expect(stop).toBeVisible()
})

test('the surface crosses the page and leaves the first result readable below the topics', async ({ page, isMobile }) => {
  const width = isMobile ? 320 : 1440
  await page.setViewportSize({ width, height: isMobile ? 640 : 800 })
  await page.goto('/posts/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const space = page.getByRole('region', { name: '话题空间' })
  const field = space.getByRole('group', { name: '文章话题' })
  const canvas = await field.locator('canvas').first().boundingBox()
  const labels = await field.boundingBox()
  const first = space.getByRole('list').getByRole('link').first()
  await expect(first).toBeInViewport({ ratio: 1 })
  const article = await first.boundingBox()
  if (!canvas || !labels || !article) throw Error('Missing surface or results')
  expect(canvas.x).toBeCloseTo(0, 0)
  expect(canvas.width).toBe(await page.evaluate(() => document.documentElement.clientWidth))
  expect(article.y).toBeGreaterThanOrEqual(labels.y + labels.height)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  const search = page.getByRole('searchbox')
  if (isMobile) await search.tap()
  else await search.click()
  await expect(search).toBeFocused()
  await page.keyboard.type('RAG')
  await expect(search).toHaveValue('RAG')
  await expect(page.getByRole('link', { name: /^RAG · 检索增强生成/ })).toBeVisible()
})

test('home and archive serve reading links without loading the assistant or article bodies', async ({ page, request }) => {
  const manifest: Record<string, { file: string }> = JSON.parse(readFileSync('dist/.vite/pages.json', 'utf8'))
  const resources = new Set<string>()
  page.on('request', req => resources.add(new URL(req.url()).pathname))
  const home = await (await request.get('/')).text()
  expect(home).toContain('精选文章')
  expect(home).toContain('想找文章，或是多了解我一点？')
  expect(home).toContain('我做 AI 应用。')
  expect(home).toContain('href="/projects/#project-jayzou"')
  expect(home).toContain('href="/ask/"')
  expect(home).not.toContain('id="chat-input"')
  const archive = await (await request.get('/posts/')).text()
  expect(archive).toContain('全部文章 · Jay Zou</title>')
  expect(archive).toContain('href="https://jayzou.me/posts/"')
  expect(archive).toContain('把英语长句拆开读，再合起来写')
  expect(archive).not.toContain('待发布')
  await page.goto('/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  await expect(page.getByRole('list', { name: '系列阅读' })).toHaveCount(0)
  const featured = page.getByRole('list', { name: '精选文章' })
  await expect(page.locator('main a[href="/ask/"]')).toHaveCount(1)
  const summary = page.locator('#activity summary')
  for (const title of await featured.getByRole('heading').allTextContents()) {
    await expect(summary).not.toContainText(title)
  }
  await expect(featured.getByRole('heading')).toHaveText([
    '跟 AI 说话，有必要这么小心吗？', '我和 Codex 追查消失的 2 px', '手写 AI Agent：工具循环、运行护栏与 MCP 实战',
  ])
  await page.getByRole('link', { name: /^全部 \d+ 篇/ }).click()
  await expect(page).toHaveURL('/posts/?view=list')
  await expect(page.getByRole('button', { name: `全部 ${latestArticles.length} 篇`, exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('region', { name: '话题空间' })).toHaveCount(0)
  const rows = page.locator('main .article-row')
  await expect(rows).toHaveCount(latestArticles.length)
  const firstTitles = [
    habitsTitle,
    ...frontendTitles,
    'React 怎样让输入框先响应，再慢慢更新列表？',
    '按钮已经出现在屏幕上了，为什么点了还要等？',
    '我已经写了 await，为什么页面还是卡住了？',
    '跟 AI 说话，有必要这么小心吗？',
    'AI 一直在进步，我怎么知道自己也在进步？',
    '上下文越长，第一段回答就来得越晚吗？',
    '从传统前端开发到 AI 全栈开发，2026 年我的开发工作流',
    '我用 Codex 做了一个订单系统，怎样验证两套后端？',
    '通用 Agent 能用同一套工具，还要自己做调研台吗？',
    '资料能全部放进上下文，还需要检索吗？',
    '聊天里的星号，为什么过一会儿才变成粗体？',
    '换个语序，阿橘就多调了一次模型',
    '我和 Codex 追查消失的 2 px',
    '我试着晚一点告诉 Codex 我的猜测',
  ]
  for (const [i, title] of firstTitles.entries()) await expect(rows.nth(i).getByRole('heading')).toHaveText(title)
  await expect(rows.filter({ hasText: '猫门认的是阿橘' })).toContainText('系列 1/3')
  await expect(rows.filter({ hasText: '手写 AI Agent' })).toContainText('系列 2/2')
  await expect(rows.filter({ hasText: '浏览器缓存省掉了哪一步？' })).toHaveAttribute('href', '/posts/frontend/cache/')
  expect(await rows.evaluateAll(links => new Set(links.map(a => a.getAttribute('href'))).size)).toEqual(latestArticles.length)
  expect([...resources].filter(url => url.startsWith('/api/')).sort()).toEqual(['/api/activity', '/api/desk-weather'])
  const loaded = Object.keys(manifest).filter(file => file.endsWith('.mdx') && resources.has('/' + manifest[file].file))
  expect(loaded.sort()).toEqual(['pages/Index.mdx', 'pages/posts/Index.mdx'])
  await page.getByRole('button', { name: '返回筛选' }).click()
  await expect(page.getByText('按分类筛选', { exact: true })).toBeFocused()
  await expect(page.getByRole('heading', { name: '全部文章' })).toBeInViewport()
})

test('从动态读文章，署名日期与正文记录一致，无历史的精选不补日期', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/activity/?source=articles')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const latest = page.locator('main ol a[href^="/posts/"]').first()
  const time = await latest.evaluate(link => link.querySelector('time')?.dateTime)
  await latest.click()
  const byline = page.locator('.article-byline')
  await expect(byline.getByRole('link', { name: '作者 Jay Zou' })).toBeInViewport()
  if (time) {
    await expect(byline.locator('time')).toHaveAttribute('datetime', time)
    await expect(byline.locator('time')).toBeInViewport({ ratio: 1 })
    await expect(byline.locator('time')).toContainText(/\d{4}\.\d{2}\.\d{2}/)
  } else await expect(byline.locator('time')).toHaveCount(0)
  if (isMobile) {
    await page.addStyleTag({ content: 'html { font-size: 150% !important }' })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
    await page.evaluate(() => window.scrollBy(0, window.innerHeight))
    await expect(byline).toBeHidden()
  }
})

test('直接阅读可以找到作者和项目，手机吸顶时让位给阅读工具', async ({ page, isMobile, request }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 })
  const path = '/posts/ai/aju-article-lookup/'
  const html = await (await request.get(path)).text()
  expect(html).toContain('rel="author"')
  expect(html).toContain('href="/rss.xml"')
  await page.goto(path)
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  if (isMobile) await page.addStyleTag({ content: 'html { font-size: 125% !important }' })
  const author = page.locator('main a[rel=author]')
  await expect(author).toHaveAccessibleName('作者 Jay Zou')
  await expect(author).toBeInViewport({ ratio: 1 })
  const toolbar = page.locator('.article-actions')
  expect(await toolbar.evaluate(el => el.clientHeight)).toBeLessThanOrEqual(56)
  await author.click()
  await expect(page.getByRole('heading', { name: /你好，我是 Jay/ })).toBeVisible()
  await page.goBack()
  const projects = page.getByRole('link', { name: /看看 Jay 的项目/ })
  await projects.scrollIntoViewIfNeeded()
  if (isMobile) await expect(author).toBeHidden()
  await projects.click()
  await expect(page).toHaveURL('/projects/')
  await page.goto('/posts/js_core/')
  await expect(page.locator('main a[rel=author], main footer [href="/rss.xml"]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'RSS 订阅' })).toHaveCount(0)
})

test('RSS 和全部文章顺序一致，地址可复制，拒绝剪贴板时仍能手工订阅', async ({ page, request }) => {
  await page.goto('/posts/?view=list')
  const url = 'https://jayzou.me/rss.xml'
  await expect(page.locator('head link[rel="alternate"][type="application/rss+xml"]')).toHaveAttribute('href', '/rss.xml')
  const feed = await request.get('/rss.xml')
  expect(feed.ok()).toBe(true)
  const items = await page.evaluate(xml => {
    const doc = new DOMParser().parseFromString(xml, 'application/xml')
    if (doc.querySelector('parsererror')) throw Error('Invalid RSS')
    return Array.from(doc.querySelectorAll('rss > channel > item'), item => ({
      title: item.querySelector('title')?.textContent, url: item.querySelector('link')?.textContent,
      guid: item.querySelector('guid')?.textContent,
    }))
  }, await feed.text())
  await expect(page.locator('.latest-list a')).toHaveCount(latestArticles.length)
  expect(items).toEqual(await page.locator('.latest-list a').evaluateAll(links => links.map(a => {
    const url = 'https://jayzou.me' + a.getAttribute('href')
    return { title: a.querySelector('h3')?.textContent, url, guid: url }
  })))
  const toggle = page.getByRole('button', { name: 'RSS 订阅' })
  await toggle.click()
  await expect(page.getByRole('link', { name: url })).toHaveAttribute('href', '/rss.xml')
  await expect(page.getByRole('button', { name: '复制地址' })).toBeInViewport({ ratio: 1 })
  await page.context().grantPermissions(['clipboard-write', 'clipboard-read'])
  await page.getByRole('button', { name: '复制地址' }).click()
  await expect(page.getByRole('button', { name: '已复制' })).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url)
  await toggle.click()
  await page.locator('.latest-list a').first().click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(habitsTitle)
  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('denied')) })
  await toggle.click()
  await page.getByRole('button', { name: '复制地址' }).click()
  await expect(page.getByText('请手动选择上面的地址复制。')).toBeVisible()
  await expect(page.getByRole('link', { name: url })).toBeVisible()
})

test('current and previous series titles find the same chapters in order', async ({ page }) => {
  await page.goto('/posts/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const search = page.getByRole('searchbox')
  for (const [previous, current, count] of [
    ['AI 是怎么工作的？', 'AI 答对了，靠的是什么？', 3],
    ['从零开始开发 AI 应用', '从检索证据到 AI Agent', 2],
  ] as const) {
    for (const query of [current, previous]) {
      await search.fill(query)
      await expect(page.locator('main .article-row .row-series')).toHaveText(
        Array.from({ length: count }, (_, i) => current + ' · ' + (i + 1) + '/' + count),
      )
    }
  }
})

test('original article titles still find each renamed tutorial', async ({ page }) => {
  await page.goto('/posts/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const search = page.getByRole('searchbox')
  for (const [original, title, path] of [
    ['两层注意力，怎样从一句话里找出「鱼」？', '「鱼」在两层注意力里绕了个弯', '/posts/ai/how-attention-works/'],
    ['我先说了自己的看法，Codex 的判断会变吗？', '我试着晚一点告诉 Codex 我的猜测', '/posts/ai/codex-independent-judgment/'],
    ['浏览器缓存，究竟省掉了哪一步？', '浏览器缓存省掉了哪一步？', '/posts/frontend/cache/'],
    ['英语长句怎么拆，又怎么写？', '把英语长句拆开读，再合起来写', '/posts/english/grammar/'],
    ['没有人教它规则，它是怎么学会的？', '猫门认的是阿橘，还是坐垫？', '/posts/ai/how-ai-learns/'],
    ['一句话进入 AI 之后，发生了什么？', '「鱼」在两层注意力里绕了个弯', '/posts/ai/how-attention-works/'],
    ['AI 是怎么学会写代码，甚至自己干活的？', 'AI 写完代码，谁来运行和改错？', '/posts/ai/how-ai-follows-instructions/'],
    ['我先说了自己的看法，AI 还会独立判断吗？', '我试着晚一点告诉 Codex 我的猜测', '/posts/ai/codex-independent-judgment/'],
    ['用 Codex 从零完成一个全栈项目，从 Vue 到 Node.js、Python 和 PostgreSQL', '我用 Codex 做了一个订单系统，怎样验证两套后端？', '/posts/ai/codex-order-lab/'],
    ['英语语法的逻辑', '把英语长句拆开读，再合起来写', '/posts/english/grammar/'],
  ]) {
    await search.fill(original)
    await expect(page.getByRole('link', { name: new RegExp('^' + title) })).toHaveAttribute('href', path)
  }
})

test('featured stories return to the original row and preserve the assistant draft', async ({ page }) => {
  await page.goto('/')
  const row = page.getByRole('list', { name: '精选文章' }).getByRole('link', { name: /^跟 AI 说话/ })
  await row.click()
  const back = page.getByRole('link', { name: '← 返回精选' }).first()
  await expect(back).toHaveAttribute('href', '/')
  await page.reload()
  await expect(back).toBeVisible()
  await back.click()
  await expect(row).toBeFocused()
  await page.getByRole('link', { name: '问阿橘', exact: true }).click()
  const draft = page.locator('#chat-input')
  await draft.fill('看看缓存策略')
  await page.getByRole('link', { name: 'Jay Zou 首页' }).click()
  await expect(draft).toHaveCount(0)
  await page.getByRole('link', { name: '问阿橘', exact: true }).click()
  await expect(draft).toHaveValue('看看缓存策略')
})

test('the category underline fades on phones and slides in both directions on desktop', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 640 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/posts/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  await page.getByRole('button', { name: `全部 ${latestArticles.length} 篇`, exact: true }).click()
  await page.getByText('按分类筛选', { exact: true }).click()
  const filters = page.getByRole('group', { name: '按分类筛选' })
  const underline = filters.locator('.category-indicator')
  await expect(underline).toBeVisible()
  await expect(underline).toHaveCSS('width', '20px')
  await expect(underline).toHaveCSS('height', '2px')
  const switches = [[/^AI 应用开发/, false], [/^全部/, false], [/^英语语法/, isMobile], [/^全部/, isMobile]] as const
  for (const [name, changesRow] of switches) {
    const start = await underline.evaluate(line => {
      const box = line.getBoundingClientRect()
      return [box.x + box.width / 2, box.y + box.height / 2]
    })
    const button = filters.getByRole('button', { name })
    await button.click()
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    const [first, middle, last] = await underline.evaluate(line => {
      const [animation] = line.getAnimations()
      const duration = Number(animation.effect?.getComputedTiming().duration)
      animation.pause()
      return [0, .5, 1].map(progress => {
        animation.currentTime = progress * duration
        const box = line.getBoundingClientRect()
        return [box.x + box.width / 2, box.y + box.height / 2, Number(getComputedStyle(line).opacity)]
      })
    })
    if (changesRow) expect(last[1]).not.toBeCloseTo(start[1], 0)
    else expect(last[1]).toBeCloseTo(start[1], 0)
    if (isMobile) {
      expect(first.slice(0, 2)).toEqual(last.slice(0, 2))
      expect(middle.slice(0, 2)).toEqual(last.slice(0, 2))
      expect(first[2]).toBe(0)
      expect(middle[2]).toBeGreaterThan(0)
      expect(middle[2]).toBeLessThan(1)
      expect(last[2]).toBe(1)
    } else {
      expect(first[0]).toBeCloseTo(start[0], 0)
      expect(first[1]).toBeCloseTo(start[1], 0)
      expect(middle[0]).toBeGreaterThan(Math.min(first[0], last[0]))
      expect(middle[0]).toBeLessThan(Math.max(first[0], last[0]))
    }
    const target = await button.boundingBox()
    if (!target) throw new Error('Missing category button')
    expect(last[0]).toBeCloseTo(target.x + target.width / 2, 0)
    expect(last[1]).toBeGreaterThan(target.y + target.height / 2)
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await filters.getByRole('button', { name: /^AI 通识/ }).click()
  await expect(filters.getByRole('button', { name: /^AI 通识/ }).locator('.category-indicator')).toBeVisible()
  expect(await underline.evaluate(line => line.getAnimations().length)).toBe(0)
})

test('article filters survive refresh, single-page tutorials and empty results', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/posts/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  await page.getByRole('button', { name: `全部 ${latestArticles.length} 篇`, exact: true }).click()
  await page.getByText('按分类筛选', { exact: true }).click()
  const filters = page.getByRole('group', { name: '按分类筛选' })
  const search = page.getByRole('searchbox')
  const frontend = filters.getByRole('button', { name: /^前端开发/ })
  await frontend.click()
  const article = page.getByRole('link', { name: /^浏览器缓存/ })
  const intro = page.getByText('对照浏览器和服务器的记录', { exact: false })
  await expect(intro).toBeVisible()
  await search.fill('缓存')
  await expect(intro).toHaveCount(0)
  await expect(article).toBeVisible()
  await search.fill('304 200')
  await expect(article).toBeVisible()
  await page.reload()
  await expect(search).toHaveValue('304 200')
  await expect(frontend).toHaveAttribute('aria-pressed', 'true')
  const url = page.url()
  await article.click()
  await page.getByRole('link', { name: /返回全部文章/ }).first().click()
  await expect(page).toHaveURL(url)
  await expect(article).toBeFocused()
  await filters.getByRole('button', { name: /^AI 通识/ }).click()
  await expect(article).toHaveCount(0)
  await page.getByRole('button', { name: '查看全部分类' }).click()
  await expect(search).toHaveValue('304 200')
  await expect(article).toBeVisible()
  await search.fill('肯定匹配不到的词')
  await page.getByRole('button', { name: '清除关键词' }).click()
  await expect(search).toBeFocused()
  await expect(search).toHaveValue('')
  await filters.getByRole('button', { name: /^AI 通识/ }).click()
  await expect(page.locator('main .article-row')).toHaveCount(6)
  await search.fill('鱼 QKV')
  await expect(page.getByRole('link', { name: /^「鱼」/ })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('series and individual articles share a category without sharing pagination', async ({ page, request }) => {
  const html = await (await request.get('/posts/ai-basics/')).text()
  expect(html).toContain('AI 通识 · Jay Zou</title>')
  const description = '训练用的例子、对话的上文，甚至你提问时的一句猜测，都可能影响模型的回答。'
  expect(html).toContain('name="description" content="' + description + '"')
  expect(html).toContain('href="https://jayzou.me/posts/ai-basics/"')
  expect(html).not.toContain('href="/posts/ai/why-ai-is-smart/"')
  expect(html).not.toContain('href="/posts/ai/llm-sse-streaming-chat/"')
  await page.goto('/posts/')
  await page.getByRole('button', { name: `全部 ${latestArticles.length} 篇`, exact: true }).click()
  await page.getByText('按分类筛选', { exact: true }).click()
  await page.getByRole('button', { name: 'AI 通识 6' }).click()
  const group = page.getByRole('region', { name: 'AI 通识', exact: true })
  await expect(group.getByText(description, { exact: true })).toBeVisible()
  const chapters = group.getByRole('list', { name: 'AI 答对了，靠的是什么？' })
  await expect(chapters.getByRole('heading')).toHaveText([
    '猫门认的是阿橘，还是坐垫？',
    '「鱼」在两层注意力里绕了个弯', 'AI 写完代码，谁来运行和改错？',
  ])
  await expect(group.getByRole('list', { name: '独立文章' }).getByRole('link')).toHaveCount(3)
  await expect(group.getByRole('link', { name: 'AI 通识目录' })).toHaveCount(0)
  await page.goto('/posts/ai-basics/')
  await expect(page.getByRole('navigation', { name: '文章分类' }).getByRole('link', { name: 'AI 通识' }))
    .toHaveAttribute('aria-current', 'page')
  const single = page.getByRole('link', { name: /^我试着晚一点告诉 Codex/ })
  await single.click()
  await expect(page).toHaveURL('/posts/ai/codex-independent-judgment/')
  await expect(page.getByRole('navigation', { name: /AI 答对了，靠的是什么/ })).toHaveCount(0)
  const footer = page.getByRole('navigation', { name: '继续阅读' })
  await expect(footer.getByRole('link')).toHaveCount(2)
  await expect(footer.getByRole('link', { name: /下一篇|上一篇/ })).toHaveCount(0)
  await expect(footer.getByRole('link', { name: /接着读.*AI 一直在进步/ })).toHaveAttribute('href', '/posts/ai/growing-with-ai/')
  await footer.getByRole('link', { name: '返回AI 通识目录' }).click()
  await expect(single).toBeFocused()
  await page.getByRole('searchbox').fill('AI 答对了，靠的是什么')
  await expect(page.locator('main .article-row')).toHaveCount(3)
  await page.getByRole('searchbox').fill('QKV')
  const second = page.getByRole('link', { name: /^「鱼」在两层注意力里/ })
  await expect(second).toContainText('AI 答对了，靠的是什么？ · 2/3')
  await second.click()
  await footer.getByRole('link', { name: /下一篇/ }).click()
  await expect(footer.getByRole('link', { name: /下一篇/ })).toHaveCount(0)
  await expect(footer.getByRole('link', { name: /开发实践/ })).toHaveAttribute('href', '/posts/ai/rag-knowledge-base/')
  await expect(footer.getByRole('link', { name: /独立文章/ })).toHaveCount(0)
  await footer.getByRole('link', { name: '返回AI 通识目录' }).click()
  await expect(page.getByRole('searchbox')).toHaveValue('QKV')
  await expect(second).toBeFocused()
})

test('the two development chapters keep their index entry and link to the series', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/posts/')
  await page.getByRole('button', { name: `全部 ${latestArticles.length} 篇`, exact: true }).click()
  const development = page.getByRole('link', { name: /^RAG · 检索增强生成/ })
  await development.click()
  await expect(page).toHaveURL('/posts/ai/rag-knowledge-base/')
  const chapters = page.getByRole('navigation', { name: /从检索证据到 AI Agent/ })
  await expect(chapters.locator('[aria-current=page]')).toHaveText('1 RAG')
  await expect(page.getByRole('navigation', { name: '继续阅读' }).getByRole('link', { name: /上一篇/ })).toHaveCount(0)
  await chapters.getByRole('link', { name: /第 2 篇/ }).click()
  await expect(page).toHaveURL('/posts/ai/agent-loop-guardrails-mcp/')
  await expect(chapters.locator('[aria-current=page]')).toHaveText('2 Agent')
  await expect(page.getByRole('link', { name: /接着读.*调研台/ })).toHaveAttribute('href', '/posts/ai/research-agent-or-tools/')
  await page.reload()
  await page.getByRole('link', { name: /返回全部文章/ }).first().click()
  await expect(development).toBeFocused()
  await development.click()
  await page.getByRole('link', { name: /从检索证据到 AI Agent 1\/2/ }).click()
  await expect(page).toHaveURL('/posts/?category=ai#series-ai-development')
  await expect(page.locator('#series-ai-development')).toBeInViewport()
  await expect(page.getByRole('button', { name: /^AI 应用开发/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('main .article-row')).toHaveCount(10)
  await expect(page.getByRole('heading', { name: '独立文章' })).toBeVisible()
  await expect(page.getByRole('list', { name: '独立文章' }).getByRole('heading')).toHaveText([/^AI 一直在进步/, /^上下文越长/, /^通用 Agent/, /^资料能全部/, /^换个语序/, /^我和 Codex/])
})

test('the project page groups related experiments outside the article filters', async ({ page }) => {
  await page.goto('/posts/')
  for (const query of ['简明 JavaScript', '滑动窗口', '六场演出', '设计模式']) {
    await page.getByRole('searchbox').fill(query)
    const hasWork = query === '简明 JavaScript' || query === '六场演出'
    await expect(page.getByRole('status').filter({ hasText: hasWork ? '交互作品 1 项' : '没有匹配的文章' })).toBeVisible()
    const articles = page.getByRole('region', { name: '全部', exact: true })
    if (query === '简明 JavaScript') {
      // The lazy-loading article uses this work as its measurement example.
      await expect(articles.getByRole('link')).toHaveAttribute('href', '/posts/frontend/lazy-download/')
    } else await expect(articles).toHaveCount(0)
    const work = page.getByRole('region', { name: '相关交互作品' })
    if (hasWork) {
      await expect(work.getByRole('link')).toHaveCount(1)
      await expect(work).toContainText(query)
    } else await expect(page.locator('main .article-row')).toHaveCount(0)
  }
  await page.goto('/projects/')
  for (const [id, path] of [
    ['ticket-lab', 'ai/why-ai-is-smart/#heading-6'], ['interview-coach', 'ai/llm-sse-streaming-chat/#stream-broken'],
    ['react-workshop', 'frontend/react-for-vue/#reply-chunks'], ['click-lab', 'frontend/click-to-screen/'], ['festival', 'algorithm/'],
  ]) {
    await expect(page.locator('#project-' + id + ' a[href="/posts/' + path + '"]')).toHaveCount(1)
  }
})

test('分享链接进入的读者可以看全部文章，也可以沿当前文章继续探索', async ({ page }) => {
  const path = '/posts/ai/codex-independent-judgment/'
  await page.goto(path)
  const top = page.locator('.article-category').getByRole('link', { name: /全部文章/ })
  await expect(top).toHaveAttribute('href', '/posts/?view=list')
  const footer = page.getByRole('navigation', { name: '继续阅读' })
  await expect(footer.getByRole('link', { name: /全部文章/ })).toHaveAttribute('href', '/posts/?view=list')
  await footer.getByRole('link', { name: /话题空间/ }).click()
  await expect(page).toHaveURL('/posts/?near=ai%2Fcodex-independent-judgment')
  await expect(page.getByRole('region', { name: '话题空间' }).getByRole('list').getByRole('link').first()).toHaveAttribute('href', path)
  await page.goBack()
  await top.click()
  await expect(page.locator('main .article-row')).toHaveCount(latestArticles.length)
})

test('最小屏幕展开组合仍能阅读首篇，调整比重时能看到排序变化', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/posts/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const space = page.getByRole('region', { name: '话题空间' })
  await space.getByRole('button', { name: '组合话题' }).click()
  await expect(space.getByRole('list').getByRole('link').first()).toBeInViewport({ ratio: 1 })
  await space.getByRole('button', { name: '收起', exact: true }).click()
  const slider = space.getByRole('slider').first()
  const pause = space.getByRole('button', { name: '暂停空间动画' })
  const before = await pause.boundingBox()
  await slider.click()
  await expect(space.getByText(/^排序/)).toHaveText(/2.5 分.*AI 写完代码/)
  await slider.press('ArrowRight')
  await expect(space.getByText(/^排序/)).toHaveText(/2.49 分.*AI 写完代码/)
  await expect(slider).toHaveValue('51')
  await expect(space.getByText(/^排序/)).toBeInViewport({ ratio: 1 })
  expect(await pause.boundingBox()).toEqual(before)
  expect(await page.evaluate(() => scrollY)).toBe(0)
})

test('窄屏大字号下话题提示和搜索不挤占点位，英文标签保持完整', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/posts/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  await page.addStyleTag({ content: 'html { font-size: 150% !important }' })
  const space = page.getByRole('region', { name: '话题空间' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await expect(space.getByText('点话题找文章')).toBeInViewport({ ratio: 1 })
  const field = space.getByRole('group', { name: '文章话题' })
  for (const point of await field.locator('[data-orbit]').all()) {
    await expect(point).toBeInViewport({ ratio: 1 })
  }
  await expect(space.getByText('拖动调比重')).toBeInViewport({ ratio: 1 })
  const search = await page.getByRole('searchbox').boundingBox()
  const views = await page.getByRole('group', { name: '文章浏览方式' }).boundingBox()
  if (!search || !views) throw Error('缺少搜索框或浏览方式切换按钮')
  expect(Math.abs(search.y + search.height / 2 - views.y - views.height / 2)).toBeLessThan(5)
  for (const text of ['Codex', 'AI Agent']) {
    const label = space.getByRole('button', { name: new RegExp('^' + text + '，') }).getByText(text)
    expect(await label.evaluate(el => {
      const range = document.createRange()
      range.selectNodeContents(el)
      return range.getClientRects().length
    })).toBe(1)
  }
  await space.getByRole('slider').first().click()
  const ratios = space.getByText('50%', { exact: true })
  await expect(ratios).toHaveCount(2)
  for (const label of await ratios.all()) {
    await expect(label).toBeInViewport({ ratio: 1 })
    expect(await label.evaluate(el => el.clientHeight <= parseFloat(getComputedStyle(el).lineHeight) + 1)).toBe(true)
  }
  await page.getByRole('searchbox').fill('阿橘')
  await expect(page.getByRole('region', { name: '相关项目' })).toContainText('本站与阿橘')
})

test('手机放大字号后选定交集，首篇标题完整可见，仍能继续调整', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/posts/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  await page.addStyleTag({ content: 'html { font-size: 125% !important }' })
  const space = page.getByRole('region', { name: '话题空间' })
  await space.getByRole('button', { name: '组合话题' }).click()
  await space.getByRole('button', { name: '同时看AI 编程和全栈开发' }).click()
  const first = space.getByRole('list').getByRole('heading').first()
  await expect(first).toHaveText(/^从传统前端开发/)
  await expect(first).toBeInViewport({ ratio: 1 })
  await expect(space.getByRole('button', { name: '调整组合' })).toBeInViewport({ ratio: 1 })
  await expect(space.getByRole('button', { name: /^流式渲染，/ })).toBeInViewport({ ratio: 1 })
  await space.getByRole('button', { name: /^流式渲染，/ }).click()
  await expect(first).toHaveText(frontendTitles[0])
  await expect(first).toBeInViewport({ ratio: 1 })
})

test('同一个技术词带不带空格都能找到文章，保留读者的原始输入', async ({ page }) => {
  await page.goto('/posts/?view=list')
  const field = page.getByRole('searchbox')
  const links = page.locator('main .article-row')
  for (const query of ['2 px', '2px', '２ＰＸ', 'AI协作与验收', '横向滚动']) {
    await field.fill(query)
    await expect(links).toHaveCount(1)
    await expect(links).toContainText('我和 Codex 追查消失的 2 px')
    await expect(field).toHaveValue(query)
  }
  for (const query of ['AI编程', 'AI 编程']) {
    await field.fill(query)
    await expect(links).toContainText(['AI 写完代码，谁来运行和改错？', '我和 Codex 追查消失的 2 px'])
  }
  await field.fill('大模型 站内搜索')
  await expect(links).toHaveCount(1)
  await expect(links).toContainText('换个语序，阿橘就多调了一次模型')
})

test('沿正文、相关推荐和跨分类续读都能回到搜索时的那一篇', async ({ page }) => {
  await page.goto('/posts/?view=list')
  const search = page.getByRole('searchbox')
  const first = page.locator('main .article-row').first()
  const footer = page.locator('.article-pagination')
  for (const [query, via, destination] of [
    ['工作流', '正文', '/posts/ai/codex-order-lab/#heading-9'],
    ['工作流', '相关文章', '/posts/ai/codex-animation-check/'],
    ['前缀缓存', '接着读', '/posts/frontend/streaming-markdown/'],
  ]) {
    await search.fill(query)
    await expect(first).toContainText(query === '工作流' ? '从传统前端开发' : '第一段回答')
    const url = page.url()
    await first.click()
    if (via === '相关文章') await footer.locator('.article-related summary').click()
    const link = via === '正文' ? page.getByRole('link', { name: /订单实验里调换/ })
      : via === '相关文章' ? footer.locator('.article-related a') : footer.getByRole('link', { name: /接着读.*星号/ })
    await link.click()
    await expect(page).toHaveURL(destination)
    await footer.getByRole('link', { name: /返回全部文章/ }).click()
    await expect(page).toHaveURL(url)
    await expect(search).toHaveValue(query)
    await expect(first).toBeFocused()
  }
})

test('Codex 话题同分时优先精选，继续读实验后保留话题', async ({ page }) => {
  await page.goto('/posts/?topic=codex')
  const results = page.getByRole('list', { name: 'Codex相关文章' })
  const first = results.getByRole('link').first()
  await expect(first).toHaveAttribute('href', '/posts/ai/talking-to-ai/')
  await first.click()
  await page.getByRole('link', { name: /接着读.*晚一点告诉 Codex/ }).click()
  await expect(page).toHaveURL('/posts/ai/codex-independent-judgment/')
  await page.locator('.article-category').getByRole('link', { name: /返回话题空间/ }).click()
  await expect(page).toHaveURL('/posts/?topic=codex')
  await expect(first).toBeInViewport()
})

test('跨分类搜索优先展示标题与站内名称，分类筛选后也保留排序', async ({ page }) => {
  await page.goto('/posts/?view=list')
  const search = page.getByRole('searchbox')
  const top = page.locator('main .article-row').first()
  for (const [query, path] of [
    ['你确定吗', 'talking-to-ai'], ['首字延迟', 'context-first-text'], ['前缀缓存', 'context-first-text'],
    ['AI Agent', 'agent-loop-guardrails-mcp'], ['Agent', 'research-agent-or-tools'],
    ['阿橘', 'aju-article-lookup'], ['语序实验', 'aju-article-lookup'], ['AI助手', 'aju-article-lookup'],
    ['话题空间', 'codex-animation-check'], ['Codex 提问实验', 'codex-independent-judgment'],
  ]) {
    await search.fill(query)
    await expect(top).toHaveAttribute('href', '/posts/ai/' + path + '/')
  }
  await search.fill('Agent')
  const rows = page.locator('main .article-row')
  await expect(rows.nth(3)).toContainText('RAG')
  await expect(rows.nth(4)).toContainText(habitsTitle)
  await expect(rows.nth(5)).toContainText('晚一点告诉 Codex')
  await search.fill('验收')
  await expect(rows.getByRole('heading')).toHaveText([/2 px/, /工作流/, /订单系统/])
  await search.fill('长上下文')
  await expect(rows.getByRole('heading')).toHaveText([/第一段回答/, /还需要检索/])
  for (const path of ['/posts/?category=ai&q=AI+Agent', '/posts/ai/?q=AI+Agent']) {
    await page.goto(path)
    await expect(search).toHaveValue('AI Agent')
    await expect(top).toHaveAttribute('href', '/posts/ai/agent-loop-guardrails-mcp/')
    await expect(page.locator('main .article-row')).toHaveCount(3)
    await expect(page.locator('main .article-row').nth(1)).toHaveAttribute('href', '/posts/ai/research-agent-or-tools/')
  }
})

test('搜索同时保留文章、项目和原文实验，选择分类只看该类文章', async ({ page }) => {
  await page.goto('/posts/?view=list')
  const field = page.getByRole('searchbox')
  const projects = page.getByRole('region', { name: '相关项目' })
  const works = page.getByRole('region', { name: '相关交互作品' })
  await field.fill('阿橘')
  await expect(page.getByRole('region', { name: '全部', exact: true })).toContainText('换个语序')
  await expect(projects).toContainText('本站与阿橘')
  await expect(works).toContainText('简明 JavaScript')
  for (const query of ['面试教练', '断线', '会话恢复']) {
    await field.fill(query)
    await expect(projects.getByRole('link')).toHaveAttribute('href', '/projects/#project-interview-coach')
    await expect(works.getByRole('link')).toHaveCount(2)
    await expect(works.getByRole('link', { name: /Vercel AI SDK/ })).toHaveAttribute('href', '/posts/ai/llm-sse-to-ai-sdk/#sdk-confirm')
  }
  await projects.getByRole('link').click()
  await expect(page.getByRole('article', { name: '面试教练' })).toBeInViewport()
  await page.goBack()
  await expect(field).toHaveValue('会话恢复')
  await page.locator('.category-choice summary').click()
  await page.getByRole('button', { name: /^AI 应用开发/ }).click()
  await expect(projects).toHaveCount(0)
  await expect(works).toHaveCount(0)
  await page.getByRole('button', { name: '查看全部分类' }).click()
  await expect(works.getByRole('link')).toHaveCount(2)
})

test('搜索评分直达面试教练的评分案例，返回后其他查询仍进会话回执', async ({ page }) => {
  await page.goto('/posts/?view=list')
  const field = page.getByRole('searchbox')
  const sdk = page.getByRole('link', { name: /给面试教练接入 Vercel AI SDK/ })
  await field.fill('评分')
  await expect(sdk).toContainText('评分案例')
  await sdk.click()
  await expect(page).toHaveURL('/posts/ai/llm-sse-to-ai-sdk/#coach-score')
  const heading = page.getByRole('heading', { name: '同一份回答，连着三次满分' })
  await expect(heading).toBeInViewport({ ratio: 1 })
  await page.goBack()
  await expect(field).toHaveValue('评分')
  await field.fill('面试教练 评分')
  await expect(sdk).toHaveAttribute('href', '/posts/ai/llm-sse-to-ai-sdk/#coach-score')
  await field.fill('断线')
  await expect(sdk).toContainText('会话与回执')
  await expect(sdk).toHaveAttribute('href', '/posts/ai/llm-sse-to-ai-sdk/#sdk-confirm')
})

test('按完整的项目名称找入口，返回保留搜索', async ({ page }) => {
  await page.goto('/posts/?view=list')
  const field = page.getByRole('searchbox')
  await field.fill('AskLOL')
  await expect(page.getByRole('link', { name: /查看项目 · AskLOL/ })).toHaveAttribute('href', '/projects/#project-asklol')
  await field.fill('句间')
  await page.getByRole('link', { name: /查看项目 · 句间/ }).click()
  await expect(page.getByRole('article', { name: '句间' })).toBeInViewport()
  await page.goBack()
  await expect(field).toHaveValue('句间')
  await field.fill('句')
  await expect(page.getByRole('link', { name: /查看项目/ })).toHaveCount(0)
})

test('文章无匹配时可以直达作品，返回保留关键词，问阿橘只填草稿', async ({ page }) => {
  const calls: string[] = []
  page.on('request', req => { if (req.url().endsWith('/api/chat')) calls.push(req.url()) })
  await page.goto('/posts/?view=list')
  const search = page.getByRole('searchbox')
  await search.fill('闭包')
  await expect(page.getByRole('status').filter({ hasText: /^交互作品 1 项$/ })).toBeVisible()
  const work = page.getByRole('region', { name: '相关交互作品' }).getByRole('link', { name: /简明 JavaScript/ })
  await expect(work).toHaveAttribute('href', '/posts/js_core/#heading-23')
  await work.click()
  await expect(page).toHaveURL('/posts/js_core/#heading-23')
  await page.getByRole('link', { name: /返回搜索结果/ }).first().click()
  await expect(search).toHaveValue('闭包')
  await expect(work).toBeFocused()
  await page.getByRole('link', { name: '问阿橘', exact: true }).click()
  const input = page.locator('#chat-input')
  await expect(input).toHaveValue('有哪些关于闭包的文章？')
  await input.fill('原来的草稿')
  await page.goBack()
  await search.fill('RAG')
  await expect(page.getByRole('region', { name: '相关交互作品' })).toHaveCount(0)
  await page.getByRole('link', { name: '问阿橘', exact: true }).click()
  await expect(input).toHaveValue('原来的草稿')
  await expect(page.getByRole('group', { name: '保留当前草稿' })).toContainText('RAG')
  expect(calls).toEqual([])
})
