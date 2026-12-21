import { test, expect } from './fixtures'

const saturday = new Date('2027-01-30T15:30:00+08:00')

test('a weekend kick follows the moving ball without petting, recording a visitor or changing the feed', async ({ page, isMobile }) => {
  await page.clock.install({ time: saturday })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const writes: string[] = []
  await page.route('**/api/desk-cat/interact', route => {
    writes.push(route.request().postDataJSON().action)
    return route.fulfill({ json: {} })
  })
  await page.goto('/?desk=yard')
  const desk = page.locator('#activity')
  const cat = desk.locator('svg[data-scene=yard]')
  await expect(cat.locator('[data-door]')).toBeVisible()
  await expect(cat.locator('[data-lawn]')).toBeVisible()
  await expect(page.getByRole('button', { name: '慢放检查' })).toHaveCount(0)
  const summary = await desk.locator('summary').innerText()
  const hit = cat.locator('[data-yard-hit]')
  if (isMobile) await hit.tap()
  else await hit.click()
  await expect(cat).toHaveAttribute('data-game', 'chase')
  const frames = await cat.evaluate(svg => {
    const animations = svg.getAnimations({ subtree: true })
    function sample(ms: number) {
      for (const motion of animations) {
        motion.pause()
        motion.currentTime = ms
      }
      // The bounding box of a rotated SVG box includes its empty corners.
      // Project the ellipse radii to measure the actual edge of the paw.
      const paw = svg.querySelector<SVGEllipseElement>('[data-paw=far] ellipse')!
      const ball = svg.querySelector<SVGCircleElement>('[data-yard-ball] circle')!
      const p = paw.getScreenCTM()!
      const b = ball.getScreenCTM()!
      const bottom = p.f + Math.hypot(p.b * paw.rx.baseVal.value, p.d * paw.ry.baseVal.value)
      const top = b.f - Math.hypot(b.b, b.d) * ball.r.baseVal.value
      return { x: b.e, gap: top - bottom, center: b.e - p.e }
    }
    return [sample(0), sample(700), sample(1850), sample(2800)]
  })
  expect(frames[1].x).toBeGreaterThan(frames[0].x + 10)
  expect(frames[2].x).toBeCloseTo(frames[1].x, 0)
  expect(Math.abs(frames[2].gap)).toBeLessThan(2)
  expect(Math.abs(frames[2].center)).toBeLessThan(2)
  expect(frames[3].x).toBeCloseTo(frames[0].x, 0)
  expect(await desk.locator('summary').innerText()).toEqual(summary)
  expect(writes).toEqual([])
  expect(await page.evaluate(() => localStorage.getItem('jay-desk-cat-v1'))).toBeNull()
  await desk.getByRole('button', { name: '摸一摸阿橘' }).click()
  await expect(cat).toHaveAttribute('data-mood', 'pet')
  await expect(cat).not.toHaveAttribute('data-game')
  await page.clock.fastForward(1800)
  await desk.getByRole('button', { name: '拨小球陪阿橘玩' }).press('Enter')
  await expect(cat).toHaveAttribute('data-game', 'chase')
  await desk.getByRole('button', { name: '给阿橘一条小鱼干' }).click()
  await expect(cat.locator('[data-fish]')).toBeVisible()
  await expect.poll(() => writes).toEqual(['pet', 'feed'])
})

test('weekend play yields to music, work and real rest, then leaves at a makeup Sunday', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-30T23:58:00+08:00') })
  let headers: Record<string, string> = { 'x-codex-working': '0' }
  await page.route('**/api/activity', route => route.fulfill({ headers, json: [] }))
  await page.goto('/')
  const cat = page.locator('#activity svg[data-scene]')
  await expect(cat.locator('[data-porch-light]')).toBeVisible()
  await expect(cat.locator('[data-fireflies]')).toBeVisible()
  await expect(cat).toHaveAttribute('data-game', /^(ball|roll|leaf)$/)
  for (const [state, scene] of [
    [{ 'x-netease-track': encodeURIComponent(JSON.stringify({ title: '夏夜', artist: '歌手' })) }, 'listening'],
    [{ 'x-codex-working': '1' }, 'coding'],
    [{ 'x-desk-task': 'testing' }, 'testing'],
    [{ 'x-cat-pose': 'nap' }, 'nap'],
    [{}, 'yard'],
  ] as const) {
    headers = { 'x-codex-working': '0', ...state }
    await page.clock.fastForward(16_000)
    await expect(cat).toHaveAttribute('data-scene', scene)
    if (scene !== 'yard') await expect(cat.locator('[data-yard-ball]')).toHaveCount(0)
  }
  await page.clock.fastForward(41_000)
  await expect(cat.locator('[data-calendar=work]')).toBeVisible()
  await expect(cat.locator('[data-yard]')).toHaveCount(0)
  await expect(cat).not.toHaveAttribute('data-working')
})

test('a weekday holiday follows the same weather and live activity rules until the break ends', async ({ page }) => {
  const holiday = new Date('2026-10-07T23:59:00+08:00')
  await page.clock.install({ time: holiday })
  let sky = 'clear'
  let working = false
  await page.route('**/api/desk-weather', route => route.fulfill({
    json: { sky, at: holiday.getTime(), daylight: false, celsius: 23, stale: false },
  }))
  await page.route('**/api/activity', route => route.fulfill({
    headers: { 'x-codex-working': working ? '1' : '0' }, json: [],
  }))
  await page.goto('/')
  const cat = page.locator('#activity svg[data-scene]')
  const yard = cat.locator('[data-yard][data-day=holiday]')
  await expect(yard.locator('[data-occasion=national]')).toBeVisible()
  await cat.locator('[data-yard-hit]').click()
  await expect(cat).toHaveAttribute('data-game', 'chase')

  working = true
  await page.clock.fastForward(11_000)
  await expect(cat).toHaveAttribute('data-scene', 'coding')
  await expect(cat).not.toHaveAttribute('data-game')
  working = false
  sky = 'rain'
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect(cat.locator('[data-room]')).toHaveAttribute('data-weather', 'rain')
  await expect(cat).not.toHaveAttribute('data-working')
  await expect(yard).toHaveCount(0)
  sky = 'clear'
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect(yard).toBeVisible()
  await page.clock.fastForward(51_000)
  await expect(cat.locator('[data-room]')).toHaveAttribute('data-day', 'weekday')
  await expect(cat.locator('[data-yard-ball]')).toHaveCount(0)
})

test('the porch keeps the ball dry, storms move play inside and reduced motion keeps a static response', async ({ page }) => {
  await page.clock.setFixedTime(saturday)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  let sky = 'drizzle'
  await page.route('**/api/desk-weather', route => route.fulfill({
    json: { sky, at: saturday.getTime(), daylight: true, celsius: 18, stale: false },
  }))
  await page.goto('/')
  const cat = page.locator('#activity svg[data-scene]')
  await expect(cat.locator('[data-porch]')).toBeVisible()
  await cat.locator('[data-yard-hit]').click()
  await expect(cat).toHaveAttribute('data-game', 'chase')
  expect(await cat.evaluate(svg => svg.getAnimations({ subtree: true }).length)).toBe(0)
  sky = 'storm'
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect(cat.locator('[data-room]')).toHaveAttribute('data-weather', sky)
  await expect(cat.locator('[data-yard]')).toHaveCount(0)
})

test('a weekend disconnect does not replace work with an outdoor game', async ({ page }) => {
  await page.clock.install({ time: saturday })
  await page.route('**/api/activity', route => route.fulfill({ headers: { 'x-codex-working': '1' }, json: [] }))
  await page.goto('/')
  const cat = page.locator('#activity svg[data-scene]')
  await expect(cat).toHaveAttribute('data-scene', 'coding')
  await page.evaluate(() => window.dispatchEvent(new Event('offline')))
  await expect(cat).not.toHaveAttribute('data-working')
  await page.clock.fastForward(60_000)
  await expect(cat.locator('[data-yard]')).toHaveCount(0)
})
