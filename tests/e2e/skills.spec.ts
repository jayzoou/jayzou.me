import { readFileSync } from 'node:fs'
import { test, expect } from './fixtures'

test('assistant skill lights follow the themed curves, pause between laps, and respect reduced motion', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/ask/')
  const preview = page.getByRole('navigation', { name: '技能图谱预览' })
  await expect(preview).toBeHidden()
  await page.getByRole('button', { name: '展开技能图谱' }).click()
  const lights = preview.locator('svg path[data-direction]')
  await expect(lights).toHaveCount(4)

  const phases = await preview.evaluate(async element => {
    const cycle = element.getAnimations({ subtree: true }).filter(animation =>
      animation instanceof CSSAnimation && animation.effect?.getTiming().iterations === Infinity)
    await Promise.all(cycle.map(animation => animation.ready))
    const starts = [...new Set(cycle.map(animation => animation.startTime))]
    const line = element.querySelector(':scope > a > span:last-child')
    const launch = line?.getAnimations()[0]
    const dot = element.querySelector('svg path[data-direction]')
    const travel = dot?.getAnimations()[0]
    const timing = launch?.effect?.getTiming()
    if (!line || !launch || !dot || !travel || typeof timing?.duration !== 'number') throw new Error('Missing skill launch animation')
    const duration = timing.duration
    launch.pause()
    travel.pause()
    const steps = [.025, .085, .14].map(progress => {
      launch.currentTime = travel.currentTime = duration * progress
      return { width: line.getBoundingClientRect().width, line: Number(getComputedStyle(line).opacity), dot: Number(getComputedStyle(dot).opacity) }
    })
    return { starts, count: cycle.length, steps }
  })
  expect(phases.count).toBe(9)
  expect(phases.starts).toHaveLength(1)
  const [opening, expanding, departure] = phases.steps
  expect(opening.line).toBeGreaterThan(0)
  expect(opening.dot).toBe(0)
  expect(expanding.width).toBeGreaterThan(opening.width)
  expect(expanding.line).toBeGreaterThan(0)
  expect(expanding.dot).toBeGreaterThan(0)
  expect(departure.line).toBe(0)
  expect(departure.dot).toBeGreaterThan(0)

  const traversals = await lights.evaluateAll((dots: SVGPathElement[]) => dots.map((dot, index) => {
    const preview = dot.closest('nav')
    const path = preview?.querySelectorAll<SVGPathElement>('svg path:not([data-direction])')[index]
    const border = preview?.querySelectorAll('li[data-direction] > span[aria-hidden="true"]')[index]
    const [animation] = dot.getAnimations()
    const borderAnimation = border?.getAnimations()[0]
    const timing = animation?.effect?.getTiming()
    if (!path || !border || !borderAnimation || !timing || typeof timing.duration !== 'number') throw new Error('Missing skill flow animation')

    animation.pause()
    borderAnimation.pause()
    const { duration, delay = 0 } = timing
    const length = path.getTotalLength()
    const samples = Array.from({ length: 201 }, (_, index) => path.getPointAtLength(length * index / 200))
    const steps = [0, .14, .22, .373, .41, .55, .7, .9, .98, 1.01, 1.22, 1.55].map(progress => {
      borderAnimation.currentTime = animation.currentTime = delay + duration * progress
      const opacity = Number(getComputedStyle(dot).opacity)
      const painted = opacity > .1 ? samples.flatMap((point, index) => dot.isPointInStroke(point) ? [index / 200] : []) : []
      return {
        painted,
        opacity,
        borderOpacity: Number(getComputedStyle(border).opacity),
      }
    })
    return { color: getComputedStyle(dot).stroke, borderColor: getComputedStyle(border).backgroundImage, steps }
  }))

  expect(traversals.map(traversal => traversal.color)).toEqual([
    'rgb(255, 191, 112)', 'rgb(143, 218, 176)', 'rgb(194, 172, 255)', 'rgb(145, 205, 251)',
  ])
  for (const { color, borderColor, steps: [start, early, middle, arrival, breath, peak, fade, pauseStart, pauseEnd, restart, secondLap, secondPeak] } of traversals) {
    expect(borderColor).toContain(color)
    expect(start.opacity).toBe(0)
    expect(early.painted.length).toBeGreaterThan(0)
    expect(middle.painted.length).toBeGreaterThan(0)
    expect(early.painted.at(-1)).toBeLessThan(.3)
    expect(middle.painted[0]).toBeGreaterThan(.4)
    expect(middle.painted.at(-1)).toBeLessThan(.8)
    expect(middle.opacity).toBe(1)
    expect(middle.borderOpacity).toBe(0)
    expect(arrival.painted[0]).toBeGreaterThan(.95)
    expect(arrival.opacity).toBeGreaterThan(0)
    expect(arrival.opacity).toBeLessThan(middle.opacity)
    expect(arrival.borderOpacity).toBeGreaterThan(0)
    expect(breath.opacity).toBe(0)
    expect(breath.borderOpacity).toBeGreaterThan(arrival.borderOpacity)
    expect(breath.borderOpacity).toBeLessThan(peak.borderOpacity)
    expect(peak.borderOpacity).toBeCloseTo(.52, 4)
    expect(fade.opacity).toBe(0)
    expect(fade.borderOpacity).toBeGreaterThan(0)
    expect(fade.borderOpacity).toBeLessThan(peak.borderOpacity)
    expect(pauseStart).toMatchObject({ opacity: 0, borderOpacity: 0 })
    expect(pauseEnd).toMatchObject({ opacity: 0, borderOpacity: 0 })
    expect(restart.opacity).toBeLessThan(.05)
    expect(secondLap.painted).toEqual(middle.painted)
    expect(secondLap.opacity).toBe(1)
    expect(secondPeak.borderOpacity).toBeCloseTo(peak.borderOpacity, 4)
  }

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(lights.first()).toHaveCSS('animation-name', 'none')
  await expect(lights.first()).toHaveCSS('opacity', '0')
  await expect(preview.locator(':scope > a > span:last-child')).toHaveCSS('opacity', '0')
  await expect(preview.locator('li[data-direction] > span[aria-hidden="true"]').first()).toHaveCSS('opacity', '0')
  await expect(preview.locator('svg path:not([data-direction])')).toHaveCount(4)
})

test('the assistant opens the selected skill direction and the series link returns to the selection', async ({ page }) => {
  const manifest: Record<string, { file: string }> = JSON.parse(readFileSync('dist/.vite/pages.json', 'utf8'))
  const graphChunk = `/${manifest['pages/skills/Index.mdx'].file}`
  const requests: string[] = []
  page.on('request', request => requests.push(new URL(request.url()).pathname))
  await page.goto('/ask/')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
  const preview = page.getByRole('navigation', { name: '技能图谱预览' })
  await expect(preview).toBeHidden()
  await page.getByRole('button', { name: '展开技能图谱' }).click()
  await expect(preview).toBeInViewport()
  await expect(preview.locator('svg[aria-hidden="true"] path:not([data-direction])')).toHaveCount(4)
  await expect(page.getByRole('textbox', { name: '向 Jay 的助手提问' })).toBeInViewport()
  expect(requests).not.toContain(graphChunk)

  const frontend = preview.getByRole('list', { name: '前端技能预览' })
  await expect(frontend.getByRole('link')).toHaveText(['JavaScript', 'React', '浏览器', '+5'])
  await expect(preview.getByRole('list', { name: '后端技能预览' }).getByRole('link')).toHaveText(['SSE', 'Node.js', 'API 可靠性', '+1'])
  await expect(preview.getByRole('list', { name: 'AI技能预览' }).getByRole('link')).toHaveText(['模型原理', 'RAG', 'Agent / MCP', '+2'])
  await expect(preview.getByRole('list', { name: '算法技能预览' }).getByRole('link')).toHaveText(['算法设计', '二分查找', 'Map 与 Set', '+1'])
  await expect(frontend.getByRole('link', { name: 'JavaScript' })).toHaveAttribute('href', '/skills/?skill=javascript')
  await expect(preview.getByRole('link', { name: '前端', exact: true })).toHaveAttribute('href', '/skills/?skill=frontend')
  await frontend.getByRole('link', { name: '查看全部前端技能' }).click()
  await expect(page).toHaveURL(/\/skills\/\?skill=frontend$/)
  await expect(page).toHaveTitle('技能图谱 · Jay Zou')
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://jayzou.me/skills/')
  await page.getByRole('button', { name: '图谱', exact: true }).click()
  const stage = page.getByRole('region', { name: '技能图谱画布' })
  await expect(stage.getByRole('button', { name: '前端', exact: true })).toHaveAttribute('aria-expanded', 'true')
  await expect(stage.getByRole('button', { name: '后端', exact: true })).toHaveAttribute('aria-expanded', 'false')
  expect(requests).toContain(graphChunk)
  await stage.getByRole('button', { name: 'Vue', exact: true }).click()
  await expect(page).toHaveURL(/\?skill=vue&view=graph$/)
  const series = page.getByRole('link', { name: /回放购物车的一次点击/ })
  await series.click()
  await expect(page.getByRole('heading', { name: 'Vue 是怎么更新页面的？', level: 1, exact: true })).toBeVisible()
  await page.goBack()
  await expect(stage.getByRole('button', { name: 'Vue', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await expect(series).toBeVisible()

  await page.getByRole('link', { name: 'Jay Zou 首页' }).click()
  await page.getByRole('link', { name: '问阿橘', exact: true }).click()
  await page.locator('#chat-input').fill('介绍一下 Jay 的技术背景')
  await page.getByRole('button', { name: '发送', exact: true }).click()
  await expect(preview).toHaveCount(0)
  await expect(page.getByRole('link', { name: '查看技能图谱 →' })).toHaveAttribute('href', '/skills/')
})

test('the skill overview opens each direction down to its topics', async ({ page }) => {
  await page.goto('/skills/')
  await page.getByRole('button', { name: '图谱', exact: true }).click()
  const stage = page.getByRole('region', { name: '技能图谱画布' })
  for (const direction of ['前端', '后端', 'AI', '算法']) {
    await expect(stage.getByRole('button', { name: direction, exact: true })).toHaveAttribute('aria-expanded', 'false')
  }
  for (const topic of ['React', 'SSE', 'RAG', '二分查找']) {
    await expect(stage.getByRole('button', { name: topic, exact: true })).toBeVisible()
  }

  const ai = stage.getByRole('button', { name: 'AI', exact: true })
  await ai.click()
  await expect(page).toHaveURL('/skills/?skill=ai&view=graph')
  await expect(stage.getByRole('button', { name: 'React', exact: true })).toHaveCount(0)
  await expect(stage.getByRole('button', { name: 'RAG', exact: true })).toBeVisible()
  await ai.click()
  await expect(page).toHaveURL('/skills/?view=graph')
  await expect(stage.getByRole('button', { name: 'React', exact: true })).toBeVisible()
})

test('the complete graph supports moving, zooming, and a readable list', async ({ page, context, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/skills/?skill=algorithm')
  await page.getByRole('button', { name: '图谱', exact: true }).click()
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
  await expect(page.getByRole('link', { name: /六场演出怎么选/ })).toHaveAttribute('href', '/posts/algorithm/')
  await expect(page.getByRole('link', { name: /圈出 100 到 200 元/ })).toHaveAttribute('href', '/posts/algorithm/binary_search/#heading-4')
})

test('switching views keeps the chosen skill and its reading link within reach', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/skills/')
  await page.getByRole('button', { name: '图谱', exact: true }).click()
  const stage = page.getByRole('region', { name: '技能图谱画布' })
  const topic = stage.getByRole('button', { name: '二分查找', exact: true })
  if (isMobile) await topic.tap()
  else await topic.click()
  const detail = page.getByRole('complementary', { name: '技能详情' })
  await expect(detail.getByRole('link', { name: /圈出 100 到 200 元/ })).toBeInViewport({ ratio: 1 })
  await expect(page).toHaveURL('/skills/?skill=binary-search&view=graph')
  const views = page.getByRole('group', { name: '浏览方式' })
  await views.getByRole('button', { name: '列表' }).click()
  const item = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: '二分查找' }) })
  await expect(item).toBeFocused()
  await expect(item).toHaveAttribute('aria-current', 'true')
  await expect(item.getByRole('link', { name: /圈出 100 到 200 元/ })).toBeInViewport({ ratio: 1 })
  await expect(views).toBeInViewport({ ratio: 1 })
  await views.getByRole('button', { name: '图谱' }).click()
  await expect(topic).toHaveAttribute('aria-pressed', 'true')
  await expect(topic).toBeInViewport({ ratio: 1 })
  await detail.getByRole('button', { name: '返回总览' }).click()
  await expect(page).toHaveURL('/skills/?view=graph')
  await expect(stage).toBeFocused()
  await expect(stage.getByRole('button', { name: 'React' })).toBeVisible()
})

test('the overview leaves controls accessible when exploring a branch or panning on touch', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/skills/')
  await page.getByRole('button', { name: '图谱', exact: true }).click()
  const stage = page.getByRole('region', { name: '技能图谱画布' })
  if (isMobile) {
    const gestures = page.getByRole('button', { name: '触屏手势' })
    await gestures.tap()
    await expect(stage).toHaveCSS('touch-action', 'none')
    await stage.getByRole('button', { name: 'Map 与 Set' }).evaluate(element => element.scrollIntoView({ block: 'end' }))
    await expect(gestures).toBeInViewport({ ratio: 1 })
    await gestures.tap()
    await expect(stage).toHaveCSS('touch-action', 'pan-y pinch-zoom')
  } else {
    const shortcuts = page.getByRole('group', { name: '切换方向' })
    await shortcuts.getByRole('button', { name: /后端/ }).click()
    await expect(stage.getByRole('button', { name: '后端' })).toHaveAttribute('aria-pressed', 'true')
    await shortcuts.getByRole('button', { name: /算法/ }).click()
    await expect(stage.getByRole('button', { name: '数据结构' })).toBeInViewport({ ratio: 1 })
    await expect(stage.getByRole('button', { name: 'SSE' })).toHaveCount(0)
  }
})

test('速览直达技能，手机首屏能看到主操作，系列内翻篇保留来路', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/skills/?skill=javascript')
  const detail = page.getByRole('complementary', { name: '技能详情' })
  await expect(detail.getByRole('link', { name: /给阿橘换围巾/ })).toBeInViewport({ ratio: 1 })
  if (isMobile) await expect(page.getByRole('button', { name: '速览' })).toHaveAttribute('aria-pressed', 'true')
  else await page.getByRole('button', { name: '速览' }).click()
  const directions = page.getByRole('group', { name: '切换方向' })
  await directions.getByRole('button', { name: /算法/ }).click()
  await expect(detail.getByRole('heading')).toHaveText('算法设计')
  await detail.getByRole('link', { name: '六场演出怎么选？' }).click()
  await expect(page).toHaveURL(/\/algorithm\/$/)
  await expect(page.getByRole('region', { name: '沿着一种选法试下去' })).toBeVisible()
  await page.getByRole('link', { name: '← 返回技能图谱' }).first().click()
  await expect(detail.getByRole('heading')).toHaveText('算法设计')
  await expect(page.getByRole('button', { name: '速览' })).toHaveAttribute('aria-pressed', 'true')
  await detail.getByRole('button', { name: /数据结构/ }).click()
  await expect(detail.getByRole('heading')).toHaveText('数据结构')
  await page.setViewportSize({ width: 1024, height: 768 })
  await page.goto('/skills/?skill=static-generation')
  await expect(detail.getByRole('link', { name: /SidePages/ })).toBeInViewport({ ratio: 1 })
})

test('列表返回恢复实际打开的技能、焦点和分享链接', async ({ page }) => {
  await page.addInitScript(() => {
    let copied = ''
    Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: async (text: string) => { copied = text }, readText: async () => copied,
    } })
  })
  await page.goto('/skills/?skill=javascript&view=list')
  const list = page.getByRole('region', { name: '技能列表' })
  await expect(list.getByRole('listitem')).toHaveCount(21)
  const vue = list.getByRole('link', { name: /回放购物车的一次点击/ })
  await vue.click()
  await expect(page).toHaveURL(/\/posts\/vue\/#heading-8$/)
  await expect(page.locator('main #heading-8')).toContainText('回到最初的那次点击')
  await page.goBack()
  await expect(vue).toBeFocused()
  await expect(vue).toBeInViewport({ ratio: 1 })
  await expect(page).toHaveURL('/skills/?skill=vue&view=list')
  const copy = list.getByRole('button', { name: '复制Vue链接' })
  await copy.click()
  await expect(copy).toContainText('已复制')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(page.url())
  await page.reload()
  await expect(list.locator('li[aria-current] h3')).toHaveText('Vue')
  await page.getByRole('group', { name: '切换方向' }).getByRole('button', { name: /算法/ }).click()
  await expect(list.getByRole('heading', { name: /算法.*4 项/ })).toBeInViewport({ ratio: 1 })
  await expect(list.getByRole('link', { name: '六场演出怎么选？' })).toBeInViewport({ ratio: 1 })
})

test('总览不因选择而重排，项目和幕后可返回原入口', async ({ page }) => {
  await page.goto('/skills/?view=graph')
  const canvas = page.getByRole('region', { name: '技能图谱画布' })
  const binary = canvas.getByRole('button', { name: '二分查找' })
  const detail = page.getByRole('complementary', { name: '技能详情' })
  await expect(binary).toBeVisible()
  await canvas.evaluate(async el => { await Promise.all(el.getAnimations({ subtree: true }).map(a => a.finished)) })
  const position = () => binary.evaluate(el => {
    if (!(el instanceof HTMLButtonElement)) throw new Error('找不到二分查找按钮')
    return [el.offsetTop, el.offsetLeft]
  })
  const initial = await position()
  await binary.click()
  await expect(detail.getByRole('heading')).toHaveText('二分查找')
  expect(await position()).toEqual(initial)
  await expect(canvas.getByRole('button', { name: 'React' })).toBeVisible()
  const toc = detail.getByRole('link', { name: /目录怎么知道/ })
  await toc.click()
  await expect(page).toHaveURL('/inside/?spot=toc')
  await page.goBack()
  await expect(toc).toBeFocused()
  await canvas.getByRole('button', { name: '前端', exact: true }).click()
  await canvas.getByRole('button', { name: '性能优化' }).click()
  await detail.getByText(/更多案例/).click()
  const project = detail.getByRole('link', { name: /WebProbe/ })
  await project.click()
  await expect(page.getByRole('article', { name: 'WebProbe' })).toBeInViewport()
  await page.goBack()
  await expect(project).toBeFocused()
  await expect(project).toBeInViewport()
})

test('技能先试 Agent 步数限制，再顺着验收问题看 AI 协作', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/skills/')
  const detail = page.getByRole('complementary', { name: '技能详情' })
  await expect(page.getByRole('button', { name: '速览' })).toHaveAttribute('aria-pressed', 'true')
  await expect(detail.getByRole('heading', { name: 'Agent / MCP' })).toBeVisible()
  const steps = detail.getByRole('link', { name: /步数上限/ })
  await expect(steps).toBeInViewport({ ratio: 1 })
  await steps.click()
  await expect(page).toHaveURL('/posts/ai/agent-loop-guardrails-mcp/#lab-guard')
  await expect(page.getByText('把模型上限从 2 步调到 3 步，任务能完成吗？')).toBeInViewport()
  const lab = page.getByRole('region', { name: '本地实验' })
  const limit = lab.getByLabel('模型上限')
  await expect(limit).toBeInViewport({ ratio: 1 })
  await expect(limit).toHaveValue('2')
  await expect(lab).toContainText('max_steps')
  await limit.selectOption('3')
  await expect(lab).toContainText('completed')
  await page.goBack()
  await expect(steps).toBeInViewport({ ratio: 1 })
  await detail.getByRole('button', { name: /怎样验收/ }).click()
  await expect(detail.getByRole('heading', { name: 'AI 协作' })).toBeVisible()
  await expect(detail).toContainText('从 35% 改成 70%')
  const experiment = detail.getByRole('link', { name: /对照 Codex 的判断/ })
  await expect(experiment).toBeInViewport({ ratio: 1 })
  await expect(experiment).toHaveAttribute('href', '/posts/ai/codex-independent-judgment/')
  await expect(detail.getByRole('link', { name: /复查话题空间多出的 2 px/ })).toHaveAttribute('href', '/projects/#project-ai-frontend-workflow')
  await expect(detail.getByRole('link', { name: 'Codex', exact: true })).toHaveAttribute('href', '/uses/?tool=codex')
})
