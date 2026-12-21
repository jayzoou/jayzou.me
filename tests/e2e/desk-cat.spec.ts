import { test, expect } from './fixtures'

test('the hanging plant and season change together at Beijing midnight without interrupting work', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-05-31T23:59:45+08:00') })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const headers = { 'x-codex-working': '1', 'x-netease-track': encodeURIComponent(JSON.stringify({ title: '夏夜', artist: '歌手' })) }
  await page.route('**/api/activity', route => route.fulfill({ headers, json: [] }))
  await page.goto('/')
  const cat = page.locator('#activity svg[data-scene]')
  const room = cat.locator('[data-room]')
  await expect(room.locator('[data-foliage="spring"]')).toBeVisible()
  await expect(room.locator('[data-flowers="bloom"]')).toBeVisible()
  await expect(room.locator('[data-moon="full"]')).toBeVisible()
  await expect(cat.locator('[data-headphones]')).toBeVisible()
  const bounds = await cat.boundingBox()
  await page.clock.fastForward(16_000)
  await expect(room.locator('[data-foliage="summer"]')).toBeVisible()
  await expect(room.locator('[data-plant="sprout"]')).toBeVisible()
  await expect(room.locator('[data-vines], [data-flowers]')).toHaveCount(0)
  await expect(cat.locator('[data-headphones]')).toBeVisible()
  await expect(cat.locator('[data-lamp]')).toBeVisible()
  await expect(cat).toHaveAttribute('data-scene', 'coding')
  expect(await cat.boundingBox()).toEqual(bounds)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await room.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0)
  await page.locator('#activity summary').click()
  await expect(page.locator('#activity ul')).not.toContainText(/新芽|垂藤|月相|满月/)
})

test('the winter window shows opposite lit halves in the two quarters and different growth stages', async ({ page }) => {
  const room = page.locator('#activity [data-room]')
  await page.route('**/api/activity', route => route.fulfill({ headers: { 'x-codex-working': '0' }, json: [] }))
  for (const [day, phase, plant] of [
    ['09', 'new', 'leaves'], ['17', 'first-quarter', 'vine'], ['20', 'waxing-gibbous', 'bud'], ['30', 'last-quarter', 'bloom'],
  ]) {
    await page.clock.setFixedTime(new Date('2026-12-' + day + 'T21:00:00+08:00'))
    await page.goto('/')
    await expect(room.locator('[data-foliage="winter"]')).toBeVisible()
    await expect(room.locator('[data-plant]')).toHaveAttribute('data-plant', plant)
    await expect(room.locator('[data-sun], [data-sunlight]')).toHaveCount(0)
    const moon = room.locator('[data-moon]')
    await expect(moon).toHaveAttribute('data-moon', phase)
    if (phase === 'new') await expect(moon.locator('path')).toHaveCount(0)
    if (!phase.endsWith('quarter')) continue
    const litSide = await moon.evaluate(group => {
      const disc = group.getBoundingClientRect()
      const lit = group.querySelector('path')!.getBoundingClientRect()
      return lit.left + lit.width / 2 > disc.left + disc.width / 2 ? 'right' : 'left'
    })
    expect(litSide).toBe(phase === 'first-quarter' ? 'right' : 'left')
  }
})

test('the weekend outfit comes off at Beijing midnight before a makeup Sunday without changing activity', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-30T23:59:45+08:00') })
  await page.route('**/api/activity', route => route.fulfill({ headers: { 'x-codex-working': '0' }, json: [] }))
  await page.goto('/')
  const cat = page.locator('#activity svg[data-scene]')
  const room = cat.locator('[data-room]')
  await expect(room).toHaveAttribute('data-day', 'weekend')
  await expect(cat.locator('[data-hat="cap"]')).toBeVisible()
  await expect(cat.locator('[data-hoodie]')).toBeVisible()
  const pose = await cat.getAttribute('data-scene')
  await page.clock.fastForward(16_000)
  await expect(room).toHaveAttribute('data-day', 'makeup')
  await expect(room.locator('[data-calendar="work"]')).toBeVisible()
  await expect(cat.locator('[data-hat], [data-hoodie]')).toHaveCount(0)
  expect(await cat.getAttribute('data-scene')).toEqual(pose)
  await expect(cat).not.toHaveAttribute('data-working')
  await expect(page.locator('#activity')).not.toContainText(/补班|休假/)
})

test('a snowy Spring Festival can turn into a birthday while the working cat keeps headphones and lamp', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-02-16T23:59:45+08:00') })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const headers = { 'x-codex-working': '1', 'x-netease-track': encodeURIComponent(JSON.stringify({ title: '新春', artist: '歌手' })) }
  await page.route('**/api/activity', route => route.fulfill({ headers, json: [] }))
  await page.route('**/api/desk-weather', route => route.fulfill({ json: {
    sky: 'snow', daylight: false, at: Date.parse('2026-02-16T23:55:00+08:00'), celsius: 0, stale: false,
  } }))
  await page.goto('/')
  const cat = page.locator('#activity svg[data-scene]')
  const room = cat.locator('[data-room]')
  await expect(room).toHaveAttribute('data-festivals', 'spring')
  await expect(room.locator('[data-envelope]')).toBeVisible()
  await expect(room.locator('[data-cake]')).toHaveCount(0)
  await page.clock.fastForward(16_000)
  await expect(room).toHaveAttribute('data-special', 'birthday')
  await expect(room).toHaveAttribute('data-weather', 'snow')
  await expect(room.locator('[data-moon]')).toHaveCount(0)
  await expect(room.locator('[data-foliage="winter"]')).toBeVisible()
  await expect(cat).toHaveAttribute('data-scene', 'coding')
  for (const prop of ['envelope', 'cake', 'balloons', 'headphones', 'lamp', 'scarf']) {
    await expect(cat.locator('[data-' + prop + ']')).toBeVisible()
  }
  await expect(cat.locator('[data-hat="party"]')).toBeVisible()
  await expect(cat.locator('[data-scarf]')).toHaveCount(1)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await room.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0)
  await page.locator('#activity summary').click()
  await expect(page.locator('#activity ul')).not.toContainText(/春节|生日|周年/)
})

test('Christmas and blog anniversaries follow the date even without weather or a work signal', async ({ page }) => {
  await page.route('**/api/activity', route => route.fulfill({ headers: { 'x-cat-pose': 'nap', 'x-codex-working': '0' }, json: [] }))
  await page.clock.setFixedTime(new Date('2026-12-25T02:00:00+08:00'))
  await page.goto('/')
  const cat = page.locator('#activity svg[data-scene="nap"]')
  await expect(cat.locator('[data-hat="santa"]')).toBeVisible()
  await expect(cat.locator('[data-tree]')).toBeVisible()
  await page.clock.setFixedTime(new Date('2027-03-30T12:00:00+08:00'))
  await page.reload()
  await expect(cat.locator('[data-cake="2"]')).toBeVisible()
  await expect(cat.locator('[data-balloons]')).toBeVisible()
  await expect(cat.locator('[data-tree], [data-hat]')).toHaveCount(0)
})

test('Shenzhen weather refreshes in place without changing the work, music or timeline', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 725 })
  let at = Date.parse('2026-12-21T11:30:00+08:00')
  await page.clock.install({ time: new Date(at) })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const headers: Record<string, string> = { 'x-codex-working': '1',
    'x-netease-track': encodeURIComponent(JSON.stringify({ title: '晴天', artist: '歌手' })) }
  await page.route('**/api/activity', route => route.fulfill({ headers, json: [] }))
  let sky = 'clear'
  let daylight = true
  let requests = 0
  const upstream: string[] = []
  page.on('request', req => { if (req.url().includes('open-meteo.com')) upstream.push(req.url()) })
  await page.route('**/api/desk-weather', route => {
    requests++
    return sky ? route.fulfill({ json: { sky, at, daylight, celsius: 23.4, stale: false } }) : route.fulfill({ status: 204 })
  })
  await page.goto('/')
  const cat = page.locator('#activity svg[data-scene]')
  const room = cat.locator('[data-room]')
  const credit = page.getByRole('link', { name: /Open-Meteo/ })
  await expect(room.locator('[data-sunlight]')).toBeVisible()
  await expect(cat.locator('[data-reaction="sun"]')).toBeVisible()
  await expect(credit).toContainText('深圳 · 晴 23°')
  await expect(cat.locator('[data-headphones]')).toBeVisible()
  await page.clock.fastForward(60_000)
  expect(requests).toBe(1)
  async function change(next: string, minutes = 15) {
    sky = next
    at += minutes * 60_000
    await page.clock.fastForward(minutes * 60_000 + 500)
    if (next) await expect(room).toHaveAttribute('data-weather', next)
  }
  await change('overcast')
  await expect(room.locator('[data-sun]')).toHaveCount(0)
  await expect(cat.locator('[data-reaction="cloud"]')).toBeVisible()
  await change('rain')
  const gaze = cat.locator('[data-reaction="window"]')
  await expect(gaze).toBeVisible()
  expect(await gaze.evaluate(head => {
    const animation = head.getAnimations()[0]
    animation.pause()
    animation.currentTime = 3200
    return parseFloat(getComputedStyle(head).rotate)
  })).toBeLessThan(-8)
  await change('snow')
  await expect(cat).toHaveAttribute('data-scene', 'coding')
  await expect(cat.locator('[data-scarf]')).toBeVisible()
  await expect(cat.locator('[data-headphones]')).toBeVisible()
  await expect(page.locator('#activity ul')).not.toContainText(/飘雪|Open-Meteo/)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await room.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0)
  delete headers['x-netease-track']
  headers['x-codex-working'] = '0'
  headers['x-cat-pose'] = 'nap'
  await page.clock.fastForward(5500)
  await expect(cat).toHaveAttribute('data-scene', 'nap')
  await expect(cat.locator('[data-scarf]')).toBeVisible()
  await expect(cat.locator('[data-reaction]')).toHaveCount(0)
  await change('')
  await expect(credit).toContainText('缓存')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await change('', 31)
  await expect(credit).toHaveCount(0)
  await expect(room).not.toHaveAttribute('data-weather')
  await expect(cat.locator('[data-scarf]')).toHaveCount(0)
  daylight = false
  await change('clear', 300)
  await expect(room.locator('[data-moon]')).toBeVisible()
  await expect(room.locator('[data-sunlight]')).toHaveCount(0)
  expect(upstream).toEqual([])
})

test('the room follows Beijing time on the homepage alone and never enables the simulator in production', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-03-30T04:59:45+08:00') })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.route('**/api/activity', route => route.fulfill({ headers: { 'x-codex-working': '0' }, json: [] }))
  await page.goto('/?desk=room')
  const desk = page.locator('#activity')
  const room = desk.locator('[data-room]')
  await expect(page.getByRole('heading', { name: '阿橘的小房间' })).toHaveCount(0)
  await expect(room.locator('[data-moon]')).toBeVisible()
  await expect(desk.locator('[data-lamp]')).toHaveCount(0)
  const bounds = await desk.boundingBox()
  await page.clock.fastForward(16_000)
  await expect(room).toHaveAttribute('data-room', 'dawn')
  await expect(room.locator('[data-sun]')).toBeVisible()
  const position = await room.locator('[data-sun]').boundingBox()
  await page.clock.fastForward('07:00:00')
  const noon = await room.locator('[data-sun]').boundingBox()
  if (!position || !noon) throw new Error('The sun must stay in the window')
  expect(noon.y).toBeLessThan(position.y)
  await page.clock.fastForward('06:00:00')
  await expect(room).toHaveAttribute('data-room', 'sunset')
  await page.clock.fastForward('01:00:00')
  await expect(room.locator('[data-sun]')).toHaveCount(0)
  await expect(room.locator('[data-moon]')).toBeVisible()
  expect(await desk.boundingBox()).toEqual(bounds)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await room.evaluate(el => el.getAnimations({ subtree: true }))).toHaveLength(0)
  await desk.locator('summary').click()
  await desk.getByRole('link', { name: '查看动态时间线' }).click()
  await expect(page.locator('main header svg[data-scene]')).toBeVisible()
  await expect(page.locator('[data-room]')).toHaveCount(0)
})

test('rest changes only the portrait, yields to play, then wakes for a real Codex turn', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 725 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.clock.install({ time: new Date('2026-12-21T01:15:00+08:00') })
  const headers: Record<string, string> = { 'x-codex-working': '0', 'x-cat-pose': 'stretch' }
  await page.route('**/api/activity', route => route.fulfill({ headers, json: [] }))
  await page.goto('/')
  const desk = page.locator('#activity')
  const cat = desk.locator('svg[data-scene]')
  const summary = desk.locator('summary')
  await expect(cat).toHaveAttribute('data-scene', 'stretch')
  const text = await summary.innerText()
  for (const pose of ['yarn', 'nap']) {
    headers['x-cat-pose'] = pose
    await page.clock.fastForward(5200)
    await expect(cat).toHaveAttribute('data-scene', pose)
    expect(await summary.innerText()).toBe(text)
    expect(await cat.evaluate(el => el.getAnimations({ subtree: true }).some(a => a.playState === 'running'))).toBe(true)
  }
  await expect(cat.locator('[data-lamp]')).toHaveCount(0)
  await expect(desk).not.toContainText(/睡觉|离开|空闲|打盹|休息中/)
  await cat.click()
  await expect(cat).toHaveAttribute('data-mood', 'pet')
  await page.clock.fastForward(2000)
  await expect(cat).toHaveAttribute('data-scene', 'nap')
  delete headers['x-cat-pose']
  headers['x-codex-working'] = '1'
  headers['x-netease-track'] = encodeURIComponent(JSON.stringify({ title: '夜曲', artist: '乐手' }))
  await page.clock.fastForward(5200)
  await expect(cat).toHaveAttribute('data-scene', 'wake')
  await expect(cat.locator('[data-lamp]')).toBeVisible()
  await expect(cat.locator('[data-headphones]')).toBeVisible()
  await expect(summary).toContainText('正在用 Codex 工作')
  await page.clock.fastForward(2400)
  await expect(cat).toHaveAttribute('data-scene', 'coding')
  headers['x-cat-pose'] = 'nap'
  headers['x-codex-working'] = '0'
  await page.clock.fastForward(5200)
  await expect(cat).toHaveAttribute('data-scene', 'listening')
  delete headers['x-netease-track']
  await page.clock.fastForward(5200)
  await expect(cat).toHaveAttribute('data-scene', 'nap')
  await summary.click()
  await desk.getByRole('link', { name: '查看动态时间线' }).click()
  await expect(page.getByRole('heading', { name: '动态时间线' })).toBeVisible()
  await expect(page.locator('main [data-scene="nap"]')).toHaveCount(0)
})

test('network loss and a quiet stream cannot put the cat to sleep or declare work', async ({ page }) => {
  await page.clock.install()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  let headers: Record<string, string> = { 'x-codex-working': '0', 'x-cat-pose': 'nap' }
  await page.route('**/api/activity', route => route.fulfill({ headers, json: [] }))
  await page.goto('/')
  const cat = page.locator('#activity svg[data-scene]')
  await expect(cat).toHaveAttribute('data-scene', 'nap')
  expect(await cat.evaluate(el => el.getAnimations({ subtree: true }))).toHaveLength(0)
  await page.evaluate(() => window.dispatchEvent(new Event('offline')))
  await expect(cat).toHaveAttribute('data-scene', 'reading')
  await page.clock.fastForward(8 * 3600_000)
  await expect(cat).toHaveAttribute('data-scene', 'reading')
  headers = { 'x-codex-working': '0', 'x-cat-pose': 'away' }
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await page.clock.fastForward(30_000)
  await expect(cat).toHaveAttribute('data-scene', 'reading')
  headers['x-cat-pose'] = 'nap'
  await page.clock.fastForward(16_000)
  await expect(cat).toHaveAttribute('data-scene', 'nap')
  headers = { 'x-codex-working': '1' }
  await page.clock.fastForward(5200)
  await expect(cat).toHaveAttribute('data-scene', 'coding')
})

test('testing and deployment take turns above writing and never become timeline events', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 700 })
  await page.clock.install({ time: new Date('2026-12-21T01:15:00+08:00') })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const headers: Record<string, string> = { 'x-desk-task': 'testing', 'x-codex-working': '0' }
  await page.route('**/api/activity', route => route.fulfill({ headers, json: [] }))
  await page.goto('/')
  const desk = page.locator('#activity')
  const summary = desk.locator('summary')
  const cat = desk.locator('svg[data-scene]')
  await expect(summary).toContainText('正在测试')
  await expect(cat.locator('[data-lamp]')).toBeVisible()
  await expect(cat.locator('[data-yawn]')).toHaveCount(1)
  const checks = cat.locator('[data-checklist]')
  await expect(checks).toBeVisible()
  expect(await checks.evaluate(el => el.getAnimations({ subtree: true }).some(a => a.playState === 'running'))).toBe(true)
  headers['x-codex-working'] = '1'
  headers['x-blog-writing'] = '1'
  headers['x-netease-track'] = encodeURIComponent(JSON.stringify({ title: '夜曲', artist: '乐手' }))
  headers['x-desk-task'] = 'deploying'
  await page.clock.fastForward(6000)
  await expect(summary).toContainText('正在部署')
  await expect(summary).toContainText('夜曲')
  await expect(summary).toContainText('乐手')
  await expect(checks).toHaveCount(0)
  const rocket = cat.locator('[data-deployment]')
  await expect(rocket).toBeVisible()
  await expect(cat.locator('[data-headphones]')).toBeVisible()
  await expect(cat.locator('[data-lamp]')).toBeVisible()
  await cat.click()
  await expect(cat).toHaveAttribute('data-mood', 'pet')
  expect(await rocket.evaluate(el => el.getAnimations({ subtree: true }).every(a => a.playState === 'paused'))).toBe(true)
  await page.clock.fastForward(1800)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await rocket.evaluate(el => el.getAnimations({ subtree: true }))).toHaveLength(0)
  headers['x-desk-task'] = 'testing'
  await page.clock.fastForward(6000)
  await expect(summary).toContainText('正在测试')
  await expect(checks).toBeVisible()
  expect(await checks.evaluate(el => el.getAnimations({ subtree: true }))).toHaveLength(0)
  await expect(cat.locator('[data-headphones]')).toBeVisible()
  await summary.click()
  await expect(desk.locator('ul')).not.toContainText(/正在测试|正在部署/)
  headers['x-desk-task'] = 'unknown'
  await page.clock.fastForward(6000)
  await expect(summary).toContainText('正在写博客')
  await expect(cat.locator('[data-notebook]')).toBeVisible()
  headers['x-desk-task'] = 'deploying'
  await desk.getByRole('link', { name: '查看动态时间线' }).click()
  await expect(page.getByRole('heading', { name: '动态时间线' })).toBeVisible()
  await expect(page.locator('main')).not.toContainText(/正在测试|正在部署/)
  await expect(page.locator('main [data-deployment]')).toHaveCount(0)
})

test('writing wins on the home desk, keeps headphones and light, then yields to the current activity', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 700 })
  await page.clock.install({ time: new Date('2026-12-21T00:40:00+08:00') })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  let writing = true
  let coding = false
  let music = false
  const track = encodeURIComponent(JSON.stringify({ title: '夜曲', artist: '琴手' }))
  await page.route('**/api/activity', route => route.fulfill({
    headers: { 'x-codex-working': coding ? '1' : '0', ...(writing ? { 'x-blog-writing': '1' } : {}),
      ...(music ? { 'x-netease-track': track } : {}) },
    json: [],
  }))
  await page.goto('/')
  const desk = page.locator('#activity')
  const summary = desk.locator('summary')
  const cat = desk.locator('svg[data-scene]')
  const notebook = cat.locator('[data-notebook]')
  await expect(summary).toContainText('正在写博客')
  await expect(cat).toHaveAttribute('data-scene', 'writing')
  await expect(notebook).toBeVisible()
  await expect(cat.locator('[data-lamp]')).toBeVisible()
  expect(await notebook.evaluate(el => el.getAnimations({ subtree: true }).some(a => a.playState === 'running'))).toBe(true)
  await summary.click()
  await expect(desk.locator('ul')).not.toContainText('正在写博客')
  coding = true
  music = true
  await page.clock.fastForward(6000)
  await expect(summary).toContainText('夜曲')
  await expect(summary).toContainText('琴手')
  await expect(summary).toContainText('正在写博客')
  await expect(summary).not.toContainText('正在用 Codex 工作')
  await expect(cat.locator('[data-headphones]')).toBeVisible()
  await expect(notebook).toBeVisible()
  await cat.click()
  await expect(cat).toHaveAttribute('data-mood', 'pet')
  expect(await notebook.evaluate(el => el.getAnimations({ subtree: true }).every(a => a.playState === 'paused'))).toBe(true)
  writing = false
  await page.clock.fastForward(6000)
  await expect(cat).toHaveAttribute('data-scene', 'coding')
  await expect(summary).toContainText('正在用 Codex 工作')
  await expect(notebook).toHaveCount(0)
  await expect(cat.locator('[data-headphones]')).toBeVisible()
  coding = false
  await page.clock.fastForward(6000)
  await expect(cat).toHaveAttribute('data-scene', 'listening')
  await expect(cat.locator('[data-lamp]')).toHaveCount(0)
  writing = true
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.fastForward(6000)
  await expect(notebook).toBeVisible()
  expect(await notebook.evaluate(el => el.getAnimations({ subtree: true }))).toHaveLength(0)
  await desk.getByRole('link', { name: '查看动态时间线' }).click()
  await expect(page.getByRole('heading', { name: '动态时间线' })).toBeVisible()
  await expect(page.locator('main')).not.toContainText('正在写博客')
  await expect(page.locator('[data-notebook]')).toHaveCount(0)
})

test('the home desk follows Beijing nights, including music, interaction and daybreak', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-20T21:59:45+08:00') })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  let working = true
  let listening = false
  const song = encodeURIComponent(JSON.stringify({ title: '夜曲', artist: '钢琴' }))
  await page.route('**/api/activity', route => route.fulfill({
    headers: { 'x-codex-working': working ? '1' : '0', ...(listening ? { 'x-netease-track': song } : {}) },
    json: [],
  }))
  await page.goto('/')
  const desk = page.locator('#activity')
  const cat = desk.locator('svg[data-scene]')
  const lamp = cat.locator('[data-lamp]')
  const yawn = cat.locator('[data-yawn]')
  const headphones = cat.locator('[data-headphones]')
  await expect(cat).toHaveAttribute('data-scene', 'coding')
  await expect(lamp).toHaveCount(0)
  await desk.locator('summary').click()
  await page.clock.fastForward(16_000)
  await expect(lamp).toBeVisible()
  await expect(yawn).toHaveCount(0)
  await expect(headphones).toHaveCount(0)

  listening = true
  await page.clock.fastForward('02:00:00')
  await expect(headphones).toBeVisible()
  await expect(lamp).toBeVisible()
  await expect(yawn).toHaveCSS('opacity', '0')
  // The simulated clock drives JS timers. Seek the CSS animation independently.
  await yawn.evaluate(el => {
    const [motion] = el.getAnimations()
    motion.pause()
    motion.currentTime = (motion.effect?.getTiming().delay ?? 0) + 1000
  })
  await expect(yawn).toHaveCSS('opacity', '1')
  await cat.click()
  await expect(cat).toHaveAttribute('data-mood', 'pet')
  await expect(yawn).toHaveCount(0)
  await expect(lamp).toBeVisible()
  await expect(headphones).toBeVisible()
  await page.clock.fastForward(2000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(yawn).toHaveCSS('opacity', '0')
  expect(await cat.evaluate(el => el.getAnimations({ subtree: true }).filter(a => a instanceof CSSAnimation))).toHaveLength(0)
  await expect(lamp).toBeVisible()

  working = false
  await page.clock.fastForward(6000)
  await expect(cat).toHaveAttribute('data-scene', 'listening')
  await expect(headphones).toBeVisible()
  await expect(lamp).toHaveCount(0)
  await expect(yawn).toHaveCount(0)
  working = true
  await page.clock.fastForward(6000)
  await expect(lamp).toBeVisible()
  await page.clock.fastForward('06:00:00')
  await expect(cat).toHaveAttribute('data-scene', 'coding')
  await expect(headphones).toBeVisible()
  await expect(lamp).toHaveCount(0)
  await expect(yawn).toHaveCount(0)
})

test('a work stretch lifts both paws once, loosens the shoulders and resumes the same task', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-21T23:00:00+08:00') })
  await page.clock.pauseAt(new Date('2026-12-21T23:00:05+08:00'))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const headers = { 'x-codex-working': '1', 'x-cat-stretch': '1',
    'x-netease-track': encodeURIComponent(JSON.stringify({ title: '星空', artist: '甲乙' })) }
  await page.route('**/api/activity', route => route.fulfill({ headers, json: [] }))
  await page.goto('/')
  const desk = page.locator('#activity')
  const cat = desk.locator('svg[data-scene]')
  const arms = cat.locator('[data-stretch-paws]')
  await expect(arms).toBeVisible()
  await expect(cat).toHaveAttribute('data-scene', 'coding')
  for (const prop of ['headphones', 'lamp', 'notes']) await expect(cat.locator('[data-' + prop + ']')).toBeVisible()
  await expect(desk.locator('summary')).toContainText('星空')
  const motion = await arms.evaluate(group => {
    const animations = group.getAnimations({ subtree: true })
    const pads = Array.from(group.querySelectorAll('circle'))
    function heights(time: number) {
      for (const animation of animations) {
        animation.pause()
        animation.currentTime = time
      }
      return [pads[1], pads[4]].map(pad => pad.getBoundingClientRect().top)
    }
    return { start: heights(0), up: heights(1700), left: heights(3900), right: heights(4500) }
  })
  for (const side of [0, 1]) expect(motion.up[side]).toBeLessThan(motion.start[side])
  expect(motion.left[0]).toBeLessThan(motion.left[1])
  expect(motion.right[0]).toBeGreaterThan(motion.right[1])
  await page.clock.fastForward(6200)
  await expect(arms).toHaveCount(0)
  await page.clock.fastForward(6000)
  await expect(arms).toHaveCount(0)
  await expect(cat).toHaveAttribute('data-scene', 'coding')
  await expect(cat.locator('[data-notes="work"]')).toBeVisible()
  await expect(desk.locator('summary')).toContainText('正在用 Codex 工作')
})

test('interaction or reduced motion cancels a work stretch, and listening alone cannot start one', async ({ page }) => {
  await page.clock.install()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const headers = { 'x-codex-working': '1', 'x-cat-stretch': '1',
    'x-netease-track': encodeURIComponent(JSON.stringify({ title: '夏夜', artist: '甲' })) }
  await page.route('**/api/activity', route => route.fulfill({ headers, json: [] }))
  await page.goto('/')
  const cat = page.locator('#activity svg[data-scene]')
  const arms = cat.locator('[data-stretch-paws]')
  await expect(arms).toBeVisible()
  await cat.click()
  await expect(cat).toHaveAttribute('data-mood', 'pet')
  await expect(arms).toHaveCount(0)
  headers['x-codex-working'] = '0'
  await page.clock.fastForward(6000)
  await expect(cat).toHaveAttribute('data-scene', 'listening')
  await expect(arms).toHaveCount(0)
  headers['x-codex-working'] = '1'
  await page.clock.fastForward(6000)
  await expect(arms).toBeVisible()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(arms).toHaveCount(0)
  await expect(cat.locator('[data-notes="work"]')).toBeVisible()
  expect(await cat.evaluate(svg => svg.getAnimations({ subtree: true }).length)).toBe(0)
  await page.reload()
  await expect(cat).toHaveAttribute('data-scene', 'coding')
  await expect(arms).toHaveCount(0)
})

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
  const notes = cat.locator('[data-notes]')
  const vinyl = cat.locator('[data-vinyl]')
  await expect(notes).toHaveAttribute('data-notes', 'solo')
  await expect(vinyl).not.toHaveCSS('animation-name', 'none')
  expect(await notes.evaluate(group => group.getAnimations({ subtree: true }).length)).toBe(3)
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
  await expect(notes).toHaveAttribute('data-notes', 'work')
  expect(await notes.evaluate(group => group.getAnimations({ subtree: true }).length)).toBe(2)
  await expect(vinyl).toHaveCount(0)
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
  await expect(notes).toHaveCount(0)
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
  const pupil = desk.getByRole('button', { name: '摸摸阿橘的头' }).locator('[data-awake] circle').first()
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
