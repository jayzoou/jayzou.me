import { test, expect } from './fixtures'

test('music stays on the desk through work and play and clears independently of Codex and the timeline', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 660 })
  await page.clock.install()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const first = { title: '星空 🎧', artist: '甲 / 乙' }
  const second = { title: 'VeryLongTitle'.repeat(9), artist: 'A Very Long Artist / Another Artist' }
  let working = false
  let track: typeof first | undefined = first
  await page.route('**/api/activity', route => route.fulfill({
    headers: { 'x-codex-working': working ? '1' : '0',
      ...(track ? { 'x-netease-track': encodeURIComponent(JSON.stringify(track)) } : {}) },
    json: [],
  }))
  await page.goto('/')
  const desk = page.locator('#activity')
  const summary = desk.locator('summary')
  const cat = desk.getByRole('button', { name: '摸摸阿橘的头' }).locator('svg')
  const headphones = cat.locator('[data-headphones]')
  await expect(summary).toContainText('正在听网易云音乐')
  await expect(summary).toContainText(first.title)
  await expect(summary).toContainText(first.artist)
  await expect(cat).toHaveAttribute('data-scene', 'listening')
  await expect(headphones).toBeVisible()
  await summary.click()
  await expect(desk.locator('ul')).not.toContainText(first.title)
  working = true
  track = second
  await page.clock.fastForward(6000)
  await expect(summary).toContainText('正在用 Codex 工作')
  await expect(summary).toContainText(second.title)
  await expect(summary).toContainText(second.artist)
  await expect(summary).not.toContainText(first.title)
  await expect(cat).toHaveAttribute('data-scene', 'coding')
  await expect(headphones).toBeVisible()
  expect(await summary.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  await cat.click()
  await expect(cat).toHaveAttribute('data-mood', 'pet')
  await page.clock.fastForward(1400)
  await expect(cat).toHaveAttribute('data-working', 'true')
  await expect(headphones).toBeVisible()
  track = undefined
  await page.clock.fastForward(6000)
  await expect(summary).not.toContainText(second.title)
  await expect(headphones).toHaveCount(0)
  await expect(cat).toHaveAttribute('data-scene', 'coding')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  working = false
  track = first
  await page.clock.fastForward(16_000)
  await expect(headphones).toBeVisible()
  expect(await cat.evaluate(svg => svg.getAnimations({ subtree: true }).filter(a => a instanceof CSSAnimation))).toHaveLength(0)
  track = undefined
  await page.clock.fastForward(6000)
  await expect(cat).toHaveAttribute('data-scene', 'reading')
  await expect(headphones).toHaveCount(0)
  track = first
  await page.clock.fastForward(16_000)
  await expect(summary).toContainText(first.title)
  await desk.getByRole('link', { name: '查看动态时间线' }).click()
  await expect(page.getByRole('heading', { name: '动态时间线' })).toBeVisible()
  await expect(page.locator('main')).not.toContainText(first.title)
  await expect(page.locator('main [data-headphones]')).toHaveCount(0)
})

test('the desk follows the newest event, with live coding taking priority', async ({ page }) => {
  await page.clock.install()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  let kind = ''
  let working = false
  await page.route('**/api/activity', route => route.fulfill({
    headers: { 'x-codex-working': working ? '1' : '0' },
    json: kind ? [{ kind, repo: 'DeskDemo', at: Date.now() - 1000 }] : [],
  }))
  await Promise.all([page.waitForResponse('**/api/activity'), page.goto('/')])
  const desk = page.locator('#activity')
  const cat = desk.getByRole('button', { name: '摸摸阿橘的头' }).locator('svg')
  await expect(desk.locator('summary')).toContainText(/文章|精选/)
  await expect(cat).toHaveAttribute('data-scene', 'reading')
  const size = await cat.boundingBox()
  for (const [event, label, scene] of [
    ['created', '新建了公开仓库', 'gardening'],
    ['push', '推送了代码', 'sending'],
    ['updated', '仓库有更新', 'sending'],
    ['release', '发布了', 'launch'],
  ]) {
    kind = event
    await page.clock.fastForward(16_000)
    await expect(desk.locator('summary')).toContainText(label)
    await expect(cat).toHaveAttribute('data-scene', scene)
    expect(await cat.boundingBox()).toEqual(size)
  }
  working = true
  await page.clock.fastForward(16_000)
  await expect(cat).toHaveAttribute('data-scene', 'coding')
  kind = 'created'
  working = false
  await page.clock.fastForward(16_000)
  await expect(cat).toHaveAttribute('data-scene', 'gardening')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await desk.locator('summary').click()
  await desk.getByRole('link', { name: '查看动态时间线' }).click()
  const portrait = page.locator('main header svg[data-scene]')
  await expect(portrait).toHaveAttribute('data-scene', 'gardening')
  await page.getByRole('navigation', { name: '动态来源' }).getByText('文章').click()
  await expect(portrait).toHaveAttribute('data-scene', 'reading')
  expect(await portrait.evaluate(svg => svg.getAnimations({ subtree: true }).filter(a => a instanceof CSSAnimation))).toHaveLength(0)
})

test('the desk header highlights across the cat and title, independently of the feed', async ({ page, isMobile }) => {
  await page.goto('/')
  const desk = page.locator('#activity')
  const header = desk.locator('summary')
  await expect(header).toBeVisible()
  const card = await desk.boundingBox()
  const row = await header.boundingBox()
  if (!card || !row) throw new Error('Missing desk header')
  expect(row.x).toBe(card.x)
  expect(row.width).toBe(card.width)
  if (isMobile) return

  await page.emulateMedia({ reducedMotion: 'reduce' })
  const background = () => header.evaluate(el => getComputedStyle(el).backgroundColor)
  const rest = await background()
  await header.hover()
  const highlighted = await background()
  expect(highlighted).not.toBe(rest)
  await desk.getByRole('button', { name: '摸摸阿橘的头' }).hover()
  await expect(header).toHaveCSS('background-color', highlighted)
  await header.click()
  await desk.getByRole('link', { name: '查看动态时间线' }).hover()
  await expect(header).toHaveCSS('background-color', rest)
})

test('the cat follows the hovered action without moving its label or counting a visit', async ({ page, isMobile }) => {
  if (isMobile) return
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  const desk = page.locator('#activity')
  const header = desk.locator('summary')
  const background = await header.evaluate(el => getComputedStyle(el).backgroundColor)
  const pupil = desk.getByRole('button', { name: '摸摸阿橘的头' }).locator('circle').first()
  const pet = desk.getByRole('button', { name: '摸一摸阿橘' })
  const feed = desk.getByRole('button', { name: '给阿橘一条小鱼干' })
  await expect(pet).toBeEnabled()
  const gaze = () => pupil.evaluate(el => Number(el.getAttribute('cx')))
  const idle = await gaze()
  for (const button of [pet, feed]) {
    const icon = button.locator('svg')
    const width = () => icon.evaluate(el => el.getBoundingClientRect().width)
    const initial = await width()
    const label = await button.locator('span').boundingBox()
    await button.hover()
    await expect.poll(width).toBeGreaterThan(initial * 1.1)
    await expect(button).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await expect(header).toHaveCSS('background-color', background)
    await expect(button.locator('span')).toHaveCSS('opacity', '1')
    expect(await button.locator('span').boundingBox()).toEqual(label)
    if (button === pet) await expect.poll(gaze).toBeLessThan(22)
    else await expect.poll(gaze).toBeGreaterThan(22)
  }
  await header.hover()
  await expect.poll(gaze).toBe(idle)
  expect(await page.evaluate(() => localStorage.getItem('jay-desk-cat-v1'))).toBeNull()
})

test('the desk invites twice without writing data, then leaves the visitor alone', async ({ page }) => {
  await page.clock.install()
  let writes = 0
  await page.route('**/api/desk-cat/interact', route => { writes++; return route.fulfill({ json: {} }) })
  await page.goto('/')
  const group = page.getByRole('group', { name: '和阿橘玩' })
  const bubble = group.getByRole('status')
  const pet = group.getByRole('button', { name: '摸一摸阿橘' })
  const feed = group.getByRole('button', { name: '给阿橘一条小鱼干' })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(group).toBeInViewport()
  await expect(pet).toBeEnabled()
  await page.clock.fastForward(4100)
  await expect(bubble).toHaveText('摸摸我的头？')
  await expect(pet).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(pet.locator('span')).not.toHaveCSS('animation-name', 'none')
  await expect(feed.locator('span')).toHaveCSS('animation-name', 'none')
  await page.clock.fastForward(3000)
  await expect(bubble).toBeEmpty()
  await page.clock.fastForward(17_100)
  await expect(bubble).toHaveText('有小鱼干吗？')
  await expect(feed).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(feed.locator('span')).not.toHaveCSS('animation-name', 'none')
  await expect(pet.locator('span')).toHaveCSS('animation-name', 'none')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(feed.locator('span')).toHaveCSS('animation-name', 'none')
  await page.clock.fastForward(21_000)
  await expect(bubble).toBeEmpty()
  expect(writes).toBe(0)
  expect(await page.evaluate(() => localStorage.getItem('jay-desk-cat-v1'))).toBeNull()
})

test('narrow desk keeps touch targets separate, stops hints, and resumes typing after play', async ({ page, isMobile }) => {
  await page.setViewportSize({ width: 320, height: 660 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.clock.install()
  let writes = 0
  await page.route('**/api/activity', route => route.fulfill({ headers: { 'x-codex-working': '1' }, json: [] }))
  await page.route('**/api/desk-cat/interact', route => {
    writes++
    return route.fulfill({ json: { action: 'feed', count: 12345, firstTime: false } })
  })
  await page.goto('/')
  const desk = page.locator('#activity')
  const cat = desk.getByRole('button', { name: '摸摸阿橘的头' }).locator('svg')
  const bubble = desk.getByRole('status')
  const food = desk.getByRole('button', { name: '给阿橘一条小鱼干' })
  const pet = desk.getByRole('button', { name: '摸一摸阿橘' })
  await expect(cat).toHaveAttribute('data-working', 'true')
  const headline = desk.locator('summary [aria-live]')
  await expect(headline).toBeVisible()
  expect(await headline.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  const before = await desk.boundingBox()
  for (const button of await desk.getByRole('button').all()) {
    const rect = await button.boundingBox()
    expect(rect?.height).toBeGreaterThanOrEqual(44)
    expect(rect?.width).toBeGreaterThanOrEqual(44)
  }
  for (const action of [pet, food]) {
    const icon = await action.locator('svg').boundingBox()
    const label = await action.locator('span').boundingBox()
    if (!icon || !label) throw new Error('Missing action icon or label')
    expect(icon.width).toBeGreaterThanOrEqual(14)
    expect(icon.x).toBeCloseTo(label.x, 0)
    expect(await action.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  }
  const origin = await food.locator('svg').boundingBox()
  if (!origin) throw new Error('Missing feed icon')
  const response = page.waitForResponse('**/api/desk-cat/interact')
  if (isMobile) await food.tap()
  else await food.click()
  await response
  await expect(bubble).toHaveText('啊呜，好香！')
  await expect(cat).toHaveAttribute('data-mood', 'feed')
  await expect(cat).not.toHaveAttribute('data-working')
  await expect(food).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(food.locator('span')).not.toHaveCSS('animation-name', 'none')
  await expect(desk.locator('summary')).toContainText('正在用 Codex 工作')
  const bounds = await food.boundingBox()
  if (!bounds) throw new Error('Missing feed button')
  const start = await cat.evaluate(svg => {
    const el = svg.querySelector(':scope > g:has(> circle)')
    if (!el) throw new Error('Missing fish')
    const flight = el.getAnimations()[0]
    if (!flight) throw new Error('Missing flight from feed button')
    flight.pause()
    flight.currentTime = 0
    const box = el.getBoundingClientRect()
    flight.play()
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  })
  // Press feedback can temporarily shift the icon within its fixed hit area.
  expect(Math.abs(start.x - origin.x - origin.width / 2)).toBeLessThan(3)
  expect(Math.abs(start.y - origin.y - origin.height / 2)).toBeLessThan(3)
  if (isMobile) await expect(food.locator('svg')).not.toHaveCSS('animation-name', 'none')
  await page.mouse.click(bounds.x + 10, bounds.y + 10)
  await page.clock.fastForward(1400)
  await expect(bubble).toHaveText('加上你，有 12345 个人送过我小鱼干啦～')
  await expect(bubble).toBeInViewport({ ratio: 1 })
  const intro = await page.locator('main h1 + p').boundingBox()
  const reply = await bubble.boundingBox()
  if (!intro || !reply) throw new Error('Missing intro or cat reply')
  expect(reply.y).toBeGreaterThanOrEqual(intro.y + intro.height)
  expect(await desk.boundingBox()).toEqual(before)
  await page.clock.fastForward(500)
  await expect(cat).toHaveAttribute('data-working', 'true')
  if (isMobile) await expect(cat).not.toHaveAttribute('data-attention')
  await page.clock.fastForward(23_000)
  await expect(bubble).toBeEmpty()
  await expect(desk.locator('ul')).toBeHidden()
  expect(writes).toBe(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  if (isMobile) {
    await pet.tap()
    await expect(pet.locator('svg')).not.toHaveCSS('animation-name', 'none')
    await expect(food.locator('svg')).toHaveCSS('animation-name', 'none')
    await expect(bubble).toHaveText('呼噜呼噜～')
  }
})

test('keyboard and reduced motion keep the reply without an invalid or unavailable total', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/api/desk-cat/interact', route => route.fulfill({ json: { action: 'feed', count: 999, firstTime: true } }))
  await page.goto('/')
  const desk = page.locator('#activity')
  const pet = desk.getByRole('button', { name: '摸一摸阿橘' })
  await pet.press('Enter')
  await expect(desk.getByRole('status')).toHaveText('呼噜呼噜～')
  expect(await desk.evaluate(el => el.getAnimations({ subtree: true }).filter(animation => animation instanceof CSSAnimation).length)).toBe(0)
  await expect(pet).toBeEnabled()
  await expect(desk.getByRole('status')).toHaveText('呼噜呼噜～')
  await expect(desk.getByRole('status')).toBeEmpty()
  await expect(pet).toBeFocused()
})

test('a slow pet count cannot replace a newer feeding reply', async ({ page }) => {
  let release = () => {}
  const waiting = new Promise<void>(resolve => { release = resolve })
  await page.route('**/api/desk-cat/interact', async route => {
    const { action } = route.request().postDataJSON()
    if (action === 'pet') await waiting
    await route.fulfill({ json: { action, count: action === 'pet' ? 70 : 32, firstTime: true } })
  })
  await page.goto('/')
  const desk = page.locator('#activity')
  const bubble = desk.getByRole('status')
  const petRequest = page.waitForRequest('**/api/desk-cat/interact')
  await desk.getByRole('button', { name: '摸摸阿橘的头' }).click()
  await petRequest
  await desk.getByRole('button', { name: '给阿橘一条小鱼干' }).click()
  release()
  await expect(bubble).toHaveText('啊呜，好香！')
  await expect(bubble).toHaveText('你是第 32 个送我小鱼干的人噢～')
  await expect(bubble).toBeEmpty()
})

test('private mode keeps cat play local and never creates a visitor identifier', async ({ page }) => {
  let writes = 0
  await page.route('**/api/desk-cat/interact', route => { writes++; return route.fulfill({ json: {} }) })
  await page.addInitScript(() => sessionStorage.setItem('jay-ai-private', '1'))
  await page.goto('/')
  const desk = page.locator('#activity')
  await desk.getByRole('button', { name: '给阿橘一条小鱼干' }).click()
  await expect(desk.getByRole('status')).toHaveText('啊呜，好香！')
  await expect(desk.getByRole('status')).toBeEmpty()
  expect(await page.evaluate(() => localStorage.getItem('jay-desk-cat-v1'))).toBeNull()
  expect(writes).toBe(0)
})
