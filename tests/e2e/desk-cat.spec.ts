import type { Locator } from '@playwright/test'
import { catMoods, type CatMood } from '../../src/content/catMood'
import { test, expect } from './fixtures'

test('scrolling the desk away freezes the rain, the cat and the status, then resumes the same scene', async ({ page, isMobile }) => {
  // With only three featured articles, use a short viewport so the desk can leave it entirely.
  await page.setViewportSize({ width: isMobile ? 375 : 1280, height: 400 })
  const at = Date.parse('2026-03-24T15:00:00+08:00')
  await page.clock.setFixedTime(new Date(at))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.route('**/api/activity', route => route.fulfill({ headers: { 'x-codex-working': '1' }, json: [] }))
  await page.route('**/api/desk-weather', route => route.fulfill({
    json: { sky: 'storm', at, celsius: 20, daylight: true, stale: false },
  }))
  await page.goto('/')
  const desk = page.locator('#activity')
  const cat = desk.locator('svg[data-scene=coding]')
  await expect(cat.locator('[data-weather=storm]')).toBeVisible()
  const running = () => desk.evaluate(el => el.getAnimations({ subtree: true }).filter(a => a.playState === 'running').length)
  await expect.poll(running).toBeGreaterThan(0)
  const drops = await cat.locator('[data-window]').evaluateHandle(el => el.getAnimations({ subtree: true })
    .find(a => Number(a.effect?.getTiming().duration) < 1000 && a instanceof CSSAnimation)!)
  await desk.evaluate(el => {
    const rect = el.getBoundingClientRect()
    scrollBy({ top: rect.top + rect.height / 3, behavior: 'instant' })
  })
  await expect(desk).toBeInViewport({ ratio: .5 })
  await expect(desk).not.toBeInViewport({ ratio: .95 })
  expect(await drops.evaluate(a => a.playState)).toBe('running')
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }))
  await expect(desk).not.toBeInViewport()
  await expect.poll(running).toBe(0)
  const held = await drops.evaluate(async a => {
    await a.ready
    return a.currentTime
  })
  await expect(cat).not.toHaveAttribute('data-micro')
  await expect(cat).toHaveAttribute('data-scene', 'coding')
  expect(await drops.evaluate(async a => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    return a.currentTime
  })).toBe(held)
  await desk.scrollIntoViewIfNeeded()
  await expect.poll(() => drops.evaluate(a => a.playState)).toBe('running')
  await expect.poll(() => drops.evaluate(a => Number(a.currentTime))).toBeGreaterThan(Number(held))
})

test('the cat blinks at the visitor, licks its paw, wipes a cheek, and yields to a real touch', async ({ page }) => {
  const at = Date.parse('2026-03-24T15:00:00+08:00')
  await page.clock.install({ time: new Date(at) })
  await page.clock.pauseAt(new Date(at + 5000))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.route('**/api/activity', route => route.fulfill({ json: [] }))
  const writes: string[] = []
  await page.route('**/api/desk-cat/interact', route => {
    writes.push(route.request().postDataJSON().action)
    return route.fulfill({ json: {} })
  })
  await page.goto('/')
  const cat = page.locator('#activity svg[data-scene]')
  await expect(cat).toBeInViewport()
  await expect(page.getByRole('button', { name: '摸摸阿橘的头' })).toBeEnabled()
  await page.clock.fastForward(1800)
  await expect(cat).toHaveAttribute('data-micro', 'blink')
  const eyes = await cat.locator('[data-head]').evaluate(el => {
    const motions = el.getAnimations({ subtree: true })
    const open = el.querySelector('g[data-awake]')!
    const closed = el.querySelector('g[data-closed]')!
    const lid = el.querySelector('[data-lids] ellipse')!
    for (const motion of motions) motion.pause()
    return Array.from({ length: 115 }, (_, i) => {
      for (const motion of motions) motion.currentTime = i * 1000 / 60
      const pupil = Number(getComputedStyle(open).opacity) * parseFloat(getComputedStyle(lid).ry)
      return { pupil, line: Number(getComputedStyle(closed).opacity) }
    })
  })
  expect([eyes[0].pupil, eyes[48].pupil, eyes[114].pupil]).toEqual([6, 0, 6])
  expect(eyes.every(({ pupil, line }) => pupil > 0 ? line === 0 : line === 1)).toBe(true)
  for (let i = 0; i < 40 && await cat.getAttribute('data-micro') !== 'wash'; i++) await page.clock.fastForward(600)
  await expect(cat).toHaveAttribute('data-micro', 'wash')
  expect(writes).toEqual([])
  const frames = await cat.evaluate(el => {
    const svg = el as SVGSVGElement
    const motions = svg.getAnimations({ subtree: true })
    const point = (selector: string, x = 0) => new DOMPoint(x, 0).matrixTransform(svg.getScreenCTM()!.inverse()
      .multiply(svg.querySelector<SVGGElement>(selector)!.getScreenCTM()!))
    return Array.from({ length: 253 }, (_, i) => {
      for (const a of motions) {
        a.pause()
        a.currentTime = i * 1000 / 60
      }
      const paw = point('[data-paw=near]')
      const wrist = point('[data-foreleg=near] > g:first-child', 13)
      const mouth = point('[data-muzzle]')
      const support = point('[data-paw=far]')
      return { x: paw.x, y: paw.y, gap: Math.hypot(mouth.x - paw.x, mouth.y - paw.y), support: support.y,
        separation: Math.hypot(wrist.x - paw.x, wrist.y - paw.y) }
    })
  })
  expect(frames[56].gap).toBeLessThan(9)
  expect(frames[113].x).toBeLessThan(frames[56].x - 10)
  expect(frames[113].y).toBeLessThan(frames[56].y - 10)
  expect(frames.at(-1)!.y).toBeCloseTo(frames[0].y)
  expect(frames.every((p, i) => p.separation < .01 && Math.abs(p.support - frames[0].support) < .01 &&
    (!i || Math.hypot(p.x - frames[i - 1].x, p.y - frames[i - 1].y) < 2))).toBe(true)
  await page.getByRole('button', { name: '摸一摸阿橘' }).press('Enter')
  await expect(cat).toHaveAttribute('data-mood', 'pet')
  await expect(cat).not.toHaveAttribute('data-micro')
  await expect.poll(() => writes).toEqual(['pet'])
  // MediaQueryList dispatches on the next browser frame. Advancing the
  // simulated interaction timer alone doesn't deliver that change event.
  const preference = await page.evaluateHandle(() => ({
    changed: new Promise<void>(resolve => {
      matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => resolve(), { once: true })
    }),
  }))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await preference.evaluate(state => state.changed)
  await page.clock.fastForward(10_000)
  await expect(cat).not.toHaveAttribute('data-micro')
  expect(await cat.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0)
})

test('the pencil waits for paw contact and stays under the toes through the push', async ({ page }) => {
  const at = Date.parse('2026-03-24T15:00:00+08:00')
  await page.clock.install({ time: new Date(at) })
  await page.clock.pauseAt(new Date(at + 5000))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.route('**/api/activity', route => route.fulfill({ headers: { 'x-blog-writing': '1' }, json: [] }))
  await page.goto('/')
  const cat = page.locator('#activity svg[data-scene=writing]')
  await expect(cat.locator('[data-pencil]')).toBeVisible()
  for (let i = 0; i < 35 && await cat.getAttribute('data-micro') !== 'pencil'; i++) await page.clock.fastForward(800)
  await expect(cat).toHaveAttribute('data-micro', 'pencil')
  const sample = await cat.evaluate(svg => {
    const motions = svg.getAnimations({ subtree: true })
    return [0, 570, 660, 760, 850, 945, 1700].map(t => {
      for (const a of motions) {
        a.pause()
        a.currentTime = t
      }
      const paw = svg.querySelector('[data-paw=far] ellipse')!.getBoundingClientRect()
      const tip = svg.querySelector('[data-pencil] path')!.getBoundingClientRect()
      return { gap: tip.left - paw.right, x: tip.left }
    })
  })
  expect(sample[0].gap).toBeGreaterThan(4)
  expect(sample[1].x).toBeCloseTo(sample[0].x)
  expect(sample.slice(2, 6).every(p => Math.abs(p.gap) < .6)).toBe(true)
  expect(sample[5].x).toBeGreaterThan(sample[0].x + 2)
  expect(sample[6].gap).toBeGreaterThan(4)
})

test('midnight writing leaves room for both a pencil tap and a single yawn, then resumes blinking', async ({ page }) => {
  const at = Date.parse('2026-03-24T01:30:00+08:00')
  await page.clock.install({ time: new Date(at) })
  await page.clock.pauseAt(new Date(at + 5000))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const headers = { 'x-blog-writing': '1', 'x-netease-track': encodeURIComponent(JSON.stringify({ title: '夜曲', artist: '甲' })) }
  await page.route('**/api/activity', route => route.fulfill({ headers, json: [] }))
  await page.goto('/')
  const cat = page.locator('#activity svg[data-scene=writing]')
  await expect(cat.locator('[data-headphones]')).toBeVisible()
  const actions: string[] = []
  let previous: string | null = null
  for (let i = 0; i < 45; i++) {
    await page.clock.fastForward(1000)
    const action = await cat.getAttribute('data-micro')
    if (action && action !== previous) actions.push(action)
    if (action === 'yawn') {
      await expect(cat.locator('[data-yawn]')).toHaveCount(1)
      await expect(cat.locator('[data-pencil]')).toHaveCSS('animation-name', 'none')
    }
    if (previous === 'yawn' && !action) {
      await expect(cat.locator('[data-yawn]')).toHaveCount(0)
      await expect(cat.locator('[data-lids] ellipse').first()).not.toHaveCSS('animation-name', 'none')
    }
    previous = action
  }
  expect(actions.filter(action => action === 'yawn')).toHaveLength(1)
  expect(actions).toContain('pencil')
  expect(actions).not.toContain('tip')
  await expect(cat.locator('[data-notes=work]')).toBeVisible()
})

test('the D portrait meets the hand at the forehead or the selected ear', async ({ page, isMobile }) => {
  const at = Date.parse('2026-03-24T15:00:00+08:00')
  await page.clock.install({ time: new Date(at) })
  await page.clock.pauseAt(new Date(at + 5000))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.route('**/api/activity', route => route.fulfill({ headers: { 'x-codex-working': '1' }, json: [] }))
  await page.route('**/api/desk-cat/interact', route => route.fulfill({ json: {} }))
  await page.goto('/')
  const cat = page.locator('#activity svg[data-scene=coding]')
  await expect(cat).toHaveAttribute('data-portrait', 'D')
  for (const [x, side] of [[16, 'left-ear'], [48, 'right-ear'], [32, 'middle']] as const) {
    if (side === 'middle') await page.getByRole('button', { name: '摸摸阿橘的头' }).press('Enter')
    else {
      const point = await cat.locator('[data-face]').evaluate((el, x) => {
        const p = new DOMPoint(x, 16).matrixTransform((el as SVGGElement).getScreenCTM()!)
        return { x: p.x, y: p.y }
      }, x)
      if (isMobile) await page.touchscreen.tap(point.x, point.y)
      else await page.mouse.click(point.x, point.y)
    }
    await expect(cat).toHaveAttribute('data-pet', side)
    await expect(cat.locator('[data-hand]')).toHaveAttribute('data-hand', side === 'middle' ? 'crown' : 'ear')
    for (const time of [510, 960]) {
      await cat.evaluate((svg, t) => {
        for (const part of Array.from(svg.querySelectorAll('[data-head], [data-palm]'))) {
          for (const motion of part.getAnimations({ subtree: true })) {
            motion.pause()
            motion.currentTime = t
          }
        }
      }, time)
      await page.clock.runFor(48)
      const tip = await cat.evaluate(svg => {
        const face = svg.querySelector<SVGGElement>('[data-face]')!.getScreenCTM()!
        const hand = svg.querySelector<SVGGElement>('[data-palm]')!
        const { x, y } = new DOMPoint(0, 0).matrixTransform(face.inverse().multiply(hand.getScreenCTM()!))
        const reply = svg.closest('#activity')!.querySelector('[role=status]')!.getBoundingClientRect()
        return { x, y, gap: hand.getBoundingClientRect().top - reply.bottom }
      })
      expect(tip.gap).toBeGreaterThan(0)
      expect(Math.abs(tip.x - (side === 'middle' ? 25 : x < 32 ? 12 : 52))).toBeLessThan(4)
      expect(Math.abs(tip.y - (side === 'middle' ? 16 : 21))).toBeLessThan(3)
    }
    await page.clock.fastForward(1800)
    await expect(cat.locator('[data-hand]')).toHaveCount(0)
  }
})

test('a new track during a stroke does not move the hand onto the headphones', async ({ page }) => {
  const at = Date.parse('2026-03-24T15:00:00+08:00')
  await page.clock.install({ time: new Date(at) })
  await page.clock.pauseAt(new Date(at + 5000))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const headers: Record<string, string> = { 'x-codex-working': '0', 'x-desk-task': 'testing' }
  await page.route('**/api/activity', route => route.fulfill({ headers, json: [] }))
  await page.route('**/api/desk-cat/interact', route => route.fulfill({ json: {} }))
  await page.goto('/')
  const cat = page.locator('#activity svg[data-scene]')
  await expect(cat).toHaveAttribute('data-scene', 'testing')
  await page.clock.fastForward(4500)
  await page.getByRole('button', { name: '摸摸阿橘的头' }).press('Enter')
  const hand = cat.locator('[data-hand]')
  await expect(hand).toHaveAttribute('data-hand', 'crown')
  headers['x-netease-track'] = encodeURIComponent(JSON.stringify({ title: '星空', artist: '甲' }))
  await page.clock.fastForward(700)
  await expect(cat).toHaveAttribute('data-music', 'true')
  await expect(hand).toHaveAttribute('data-hand', 'crown')
  await expect(cat.locator('[data-headphones]')).toHaveCount(0)
  await page.clock.fastForward(1000)
  await expect(hand).toHaveCount(0)
  await expect(cat.locator('[data-headphones]')).toBeVisible()
})

test('petting either cheek follows the touch, keeps the headphones and never sends coordinates', async ({ page, isMobile }) => {
  const at = Date.parse('2026-03-24T15:00:00+08:00')
  await page.clock.install({ time: new Date(at) })
  await page.clock.pauseAt(new Date(at + 5000))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const headers = { 'x-netease-track': encodeURIComponent(JSON.stringify({ title: '晴天', artist: '甲' })) }
  await page.route('**/api/activity', route => route.fulfill({ headers, json: [] }))
  const requests: string[][] = []
  await page.route('**/api/desk-cat/interact', route => {
    requests.push(Object.keys(route.request().postDataJSON()).sort())
    return route.fulfill({ json: {} })
  })
  await page.goto('/')
  const cat = page.locator('#activity svg[data-scene=listening]')
  const face = cat.locator('[data-face]')
  await expect(cat.locator('[data-headphones]')).toBeVisible()
  const positions: number[] = []
  for (const x of [17, 47]) {
    const point = await face.evaluate((el, x) => {
      const p = new DOMPoint(x, 36).matrixTransform((el as SVGGElement).getScreenCTM()!)
      return { x: p.x, y: p.y }
    }, x)
    if (isMobile) await page.touchscreen.tap(point.x, point.y)
    else await page.mouse.click(point.x, point.y)
    await expect(cat).toHaveAttribute('data-mood', 'pet')
    await expect(cat.locator('[data-hand]')).toHaveAttribute('data-hand', 'cheek')
    await expect(cat.locator('[data-vinyl]')).toBeVisible()
    expect(await cat.locator('[data-vinyl]').evaluate(el => el.getAnimations()[0].playState)).toBe('running')
    positions.push(await face.evaluate(el => {
      const group = el as SVGGElement
      for (const motion of group.closest('[data-head]')!.getAnimations({ subtree: true })) {
        motion.pause()
        motion.currentTime = 490
      }
      const point = new DOMPoint(32, 36).matrixTransform(group.getCTM()!)
      return point.x
    }))
    await page.clock.fastForward(1800)
  }
  expect(positions[1]).toBeGreaterThan(positions[0] + 3)
  await page.getByRole('button', { name: '摸摸阿橘的头' }).press('Enter')
  await expect(cat).toHaveAttribute('data-pet', 'middle')
  await expect(cat.locator('[data-hand]')).toHaveAttribute('data-hand', 'cheek')
  await expect.poll(() => requests.length).toBe(3)
  expect(requests).toEqual(Array(3).fill(['action', 'visitorId']))
})

test('the fingertips meet the right cheek clear of the laptop screen', async ({ page }) => {
  const at = Date.parse('2026-03-24T15:00:00+08:00')
  await page.clock.install({ time: new Date(at) })
  await page.clock.pauseAt(new Date(at + 5000))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const headers = { 'x-codex-working': '1', 'x-netease-track': encodeURIComponent(JSON.stringify({ title: '晴天', artist: '甲' })) }
  await page.route('**/api/activity', route => route.fulfill({ headers, json: [] }))
  await page.route('**/api/desk-cat/interact', route => route.fulfill({ json: {} }))
  await page.goto('/')
  const cat = page.locator('#activity svg[data-scene=coding]')
  await expect(cat.locator('[data-headphones]')).toBeVisible()
  await cat.click()
  await expect(cat).toHaveAttribute('data-rub', 'right')
  for (const time of [350, 510, 720, 960, 1100]) {
    await cat.evaluate((svg, ms) => {
      for (const part of Array.from(svg.querySelectorAll('[data-head], [data-palm]'))) {
        for (const animation of part.getAnimations({ subtree: true })) {
          animation.pause()
          animation.currentTime = ms
        }
      }
    }, time)
    // Let the live contact tracker follow the paused head.
    await page.clock.runFor(32)
    const touching = await cat.evaluate(svg => {
      const palm = svg.querySelector<SVGGElement>('[data-palm]')!
      const cheek = svg.querySelector<SVGEllipseElement>('[data-face] > ellipse')!
      const screen = svg.querySelector<SVGPathElement>('[data-screen] path')!
      const tip = new DOMPoint(0, -2).matrixTransform(palm.getScreenCTM()!)
      const local = tip.matrixTransform(screen.getScreenCTM()!.inverse())
      return cheek.isPointInFill(tip.matrixTransform(cheek.getScreenCTM()!.inverse())) &&
        !screen.isPointInFill(local) && !screen.isPointInStroke(local)
    })
    expect(touching, `fingertip at ${time}ms`).toBe(true)
  }
})

test('a snack ends an idle stretch once, and petting a sleeping cat leaves the hat on the desk', async ({ page }) => {
  const at = Date.parse('2026-12-25T12:00:00+08:00')
  await page.clock.install({ time: new Date(at) })
  await page.clock.pauseAt(new Date(at + 5000))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const headers = { 'x-codex-working': '0', 'x-cat-pose': 'stretch' }
  await page.route('**/api/activity', route => route.fulfill({ headers, json: [] }))
  await page.route('**/api/desk-cat/interact', route => route.fulfill({ json: {} }))
  await page.goto('/')
  const cat = page.locator('#activity svg[data-scene]')
  await expect(cat.locator('[data-stretch-paws]')).toHaveCount(1)
  await page.getByRole('button', { name: '给阿橘一条小鱼干' }).press('Enter')
  await expect(cat.locator('[data-stretch-paws]')).toHaveCount(0)
  await page.clock.fastForward(600)
  await expect(cat.locator('[data-lick]')).toHaveCount(0)
  const visibility = await cat.locator('[data-bite]').evaluate(el => {
    const motion = el.getAnimations()[0]
    motion.pause()
    return [400, 700, 1210].map(time => {
      motion.currentTime = time
      return Number(getComputedStyle(el).opacity)
    })
  })
  expect(visibility).toEqual([0, 1, 0])
  const offsetX = await cat.locator('[data-snack]').evaluate(el => {
    const slide = el.getAnimations()[0]
    slide.pause()
    return [650, 810, 960].map(time => {
      slide.currentTime = time
      return new DOMMatrix(getComputedStyle(el).transform).e
    })
  })
  expect(offsetX[0]).toBe(0)
  expect(offsetX[1]).toBeLessThan(-10)
  expect(offsetX[1]).toBeGreaterThan(-20)
  expect(offsetX[2]).toBeLessThan(-26)
  await page.clock.fastForward(1200)
  await expect(cat.locator('[data-fish], [data-lick], [data-stretch-paws]')).toHaveCount(0)
  headers['x-cat-pose'] = 'nap'
  await page.clock.fastForward(5200)
  await expect(cat).toHaveAttribute('data-scene', 'nap')
  await cat.click()
  await expect(cat).toHaveAttribute('data-mood', 'pet')
  await expect(cat.locator('[data-head] [data-hat]')).toHaveCount(0)
  await expect(cat.locator('[data-bedside] [data-hat=santa]')).toBeVisible()
  await expect(cat.locator('[data-hand]')).toHaveCount(1)
  await expect(cat.locator('g[data-awake]')).toHaveCSS('opacity', '0')
  await expect(cat.locator('[data-curled]')).toBeVisible()
})

test('a treat lands on the moving mouth in a nap and the next task cannot replay the nap', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-21T12:00:00+08:00') })
  await page.clock.pauseAt(new Date('2026-12-21T12:00:05+08:00'))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const headers: Record<string, string> = { 'x-codex-working': '0', 'x-cat-pose': 'nap' }
  await page.route('**/api/activity', route => route.fulfill({ headers, json: [] }))
  await page.goto('/')
  const cat = page.locator('#activity svg[data-scene]')
  await expect(cat).toHaveAttribute('data-scene', 'nap')
  await page.getByRole('button', { name: '给阿橘一条小鱼干' }).click()
  await cat.evaluate(svg => {
    for (const motion of svg.querySelector('[data-head]')!.getAnimations({ subtree: true })) {
      motion.pause()
      motion.currentTime = 670
    }
  })
  await page.clock.runFor(48)
  const offset = await cat.evaluate(svg => {
    const fish = svg.querySelector<SVGGElement>('[data-fish]')!
    const mouth = svg.querySelector<SVGGElement>('[data-muzzle]')!
    const flight = fish.getAnimations()[0]
    flight.pause()
    flight.currentTime = Number(flight.effect!.getComputedTiming().endTime)
    const target = mouth.getScreenCTM()!
    const end = fish.getScreenCTM()!
    return Math.hypot(target.e - end.e, target.f - end.f)
  })
  expect(offset).toBeLessThan(.5)
  delete headers['x-cat-pose']
  headers['x-desk-task'] = 'testing'
  await page.clock.fastForward(5200)
  await expect(cat).toHaveAttribute('data-scene', 'testing')
  delete headers['x-desk-task']
  headers['x-codex-working'] = '1'
  await page.clock.fastForward(5200)
  await expect(cat).toHaveAttribute('data-scene', 'coding')
  await expect(cat.locator('[data-curled]')).toHaveCount(0)
})

test('the paw contacts the yarn before it rolls and the thread follows it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.route('**/api/activity', route => route.fulfill({ headers: { 'x-codex-working': '0', 'x-cat-pose': 'yarn' }, json: [] }))
  await page.goto('/')
  const cat = page.locator('#activity svg[data-scene=yarn]')
  await expect(cat).toBeVisible()
  const frames = await cat.evaluate(svg => {
    const animations = svg.getAnimations({ subtree: true })
    function sample(ms: number) {
      for (const motion of animations) {
        motion.pause()
        motion.currentTime = ms
      }
      const paw = svg.querySelector('[data-paw=far] ellipse')!.getBoundingClientRect()
      const ball = svg.querySelector('[data-ball] circle')!.getBoundingClientRect()
      const thread = svg.querySelector('[data-yarn] > path')!.getBoundingClientRect()
      return { gap: ball.left - paw.right, x: ball.left, rollsPastThread: ball.left > thread.right }
    }
    return {
      lifted: sample(1000), contact: sample(1300), rolled: sample(2500), returned: sample(4800),
      second: sample(7050), tap: sample(7900), stopped: sample(9600),
    }
  })
  expect(frames.lifted.gap).toBeGreaterThan(3)
  expect(frames.contact.x).toBeCloseTo(frames.lifted.x, 1)
  expect(Math.abs(frames.contact.gap)).toBeLessThan(1.5)
  expect(frames.rolled.x).toBeGreaterThan(frames.contact.x + 8)
  expect(frames.rolled.rollsPastThread).toBe(false)
  expect(frames.returned.x).toBeCloseTo(frames.lifted.x, 1)
  expect(Math.abs(frames.second.gap)).toBeLessThan(1.5)
  expect(frames.tap.x).toBeGreaterThan(frames.second.x + 4)
  expect(frames.tap.x).toBeLessThan(frames.rolled.x - 3)
  expect(frames.stopped.x).toBeCloseTo(frames.lifted.x, 1)
})

test('feeding during a glance at the window starts from the displayed head position', async ({ page }) => {
  const at = Date.parse('2026-12-21T10:00:00+08:00')
  await page.clock.install({ time: new Date(at) })
  await page.clock.pauseAt(new Date(at + 5000))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.route('**/api/activity', route => route.fulfill({ headers: { 'x-codex-working': '1' }, json: [] }))
  await page.route('**/api/desk-weather', route => route.fulfill({
    json: { sky: 'rain', at, daylight: true, celsius: 20, stale: false },
  }))
  await page.goto('/')
  const head = page.locator('#activity [data-head]')
  await expect(head.locator('[data-reaction=window]')).toBeVisible()
  const center = (start: boolean) => head.evaluate((node, start) => {
    for (const motion of node.getAnimations({ subtree: true })) {
      motion.pause()
      if (start && motion instanceof CSSAnimation) motion.currentTime = 3200
      if (!(motion instanceof CSSAnimation)) motion.currentTime = start ? 300 : 0
    }
    const face = node.querySelector('ellipse')!
    const point = new DOMPoint(face.cx.baseVal.value, face.cy.baseVal.value).matrixTransform(face.getCTM()!)
    return { x: point.x, y: point.y }
  }, start)
  const before = await center(true)
  await page.getByRole('button', { name: '给阿橘一条小鱼干' }).press('Enter')
  await expect(page.locator('#activity [data-fish]')).toHaveCount(1)
  const after = await center(false)
  expect(Math.hypot(before.x - after.x, before.y - after.y)).toBeLessThan(.5)
})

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

test('the winter window shows only the lit moon, mirrored across the cycle, and the current plant', async ({ page }) => {
  const room = page.locator('#activity [data-room]')
  await page.route('**/api/activity', route => route.fulfill({ headers: { 'x-codex-working': '0', 'x-netease-track': encodeURIComponent(JSON.stringify({ title: '晴天', artist: '歌手' })) }, json: [] }))
  let fullArea = 0
  for (const [day, phase, plant, fraction] of [
    ['24', 'full', 'bloom', 1], ['09', 'new', 'leaves', 0],
    ['13', 'waxing-crescent', 'vine', .17], ['17', 'first-quarter', 'vine', .53],
    ['20', 'waxing-gibbous', 'bud', .83], ['27', 'waning-gibbous', 'bloom', .83],
    ['30', 'last-quarter', 'bloom', .53], ['04', 'waning-crescent', 'sprout', .18],
  ] as const) {
    await page.clock.setFixedTime(new Date('2026-12-' + day + 'T21:00:00+08:00'))
    await page.goto('/')
    await expect(room.locator('[data-foliage="winter"]')).toBeVisible()
    await expect(room.locator('[data-plant]')).toHaveAttribute('data-plant', plant)
    await expect(room.locator('[data-sun], [data-sunlight]')).toHaveCount(0)
    const moon = room.locator('[data-moon]')
    await expect(moon).toHaveAttribute('data-moon', phase)
    // Render the actual moon against transparency. Count opaque pixels, including
    // any accidental dark disc, but ignore the faint halo around the lit limb.
    const { left, right, center } = await moon.evaluate(async group => {
      const svg = new XMLSerializer().serializeToString(group)
      const image = new Image()
      image.src = 'data:image/svg+xml,' + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 -10 20 20" width="100" height="100">' + svg + '</svg>')
      await image.decode()
      const ctx = document.createElement('canvas').getContext('2d')!
      ctx.drawImage(image, 0, 0)
      const { data } = ctx.getImageData(0, 0, 100, 100)
      let left = 0, right = 0
      for (let i = 0; i < 10000; i++) {
        if (data[i * 4 + 3] < 128) continue
        if (i % 100 < 50) left++
        else right++
      }
      return { left, right, center: data[5050 * 4 + 3] }
    })
    const area = left + right
    if (phase === 'full') {
      fullArea = area
      expect(center).toBe(255)
      expect(Math.abs(left - right)).toBeLessThan(20)
    } else if (phase === 'new') expect(area).toBe(0)
    else {
      const waxing = phase.startsWith('waxing') || phase === 'first-quarter'
      expect(right > left).toBe(waxing)
      if (phase.endsWith('crescent')) expect(center).toBeLessThan(32)
    }
    expect(Math.abs(area / fullArea - fraction), phase).toBeLessThan(.04)
  }
})

test('the weekend toy is put away at Beijing midnight before a makeup Sunday without changing activity', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-30T23:59:45+08:00') })
  await page.route('**/api/activity', route => route.fulfill({ headers: { 'x-codex-working': '0', 'x-netease-track': encodeURIComponent(JSON.stringify({ title: '晴天', artist: '歌手' })) }, json: [] }))
  await page.goto('/')
  const cat = page.locator('#activity svg[data-scene]')
  const room = cat.locator('[data-room]')
  await expect(room).toHaveAttribute('data-day', 'weekend')
  await expect(room.locator('[data-occasion="weekend"]')).toBeVisible()
  await expect(cat.locator('[data-hat], [data-hoodie], [data-scarf]')).toHaveCount(0)
  const pose = await cat.getAttribute('data-scene')
  await page.clock.fastForward(16_000)
  await expect(room).toHaveAttribute('data-day', 'makeup')
  await expect(room.locator('[data-calendar="work"]')).toBeVisible()
  await expect(room.locator('[data-occasion="weekend"]')).toHaveCount(0)
  await expect(cat.locator('[data-hat], [data-hoodie]')).toHaveCount(0)
  expect(await cat.getAttribute('data-scene')).toEqual(pose)
  await expect(cat).not.toHaveAttribute('data-working')
  await expect(page.locator('#activity')).not.toContainText(/补班|休假/)
})

test('a snowy Spring Festival can turn into a birthday without stacking headwear or interrupting music', async ({ page }) => {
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
  await expect(cat.locator('[data-headphones]')).toBeVisible()
  await expect(cat.locator('[data-scarf]')).toHaveCount(0)
  await page.clock.fastForward(16_000)
  await expect(room).toHaveAttribute('data-special', 'birthday')
  await expect(room).toHaveAttribute('data-weather', 'snow')
  await expect(room.locator('[data-moon]')).toHaveCount(0)
  await expect(room.locator('[data-foliage="winter"]')).toBeVisible()
  await expect(cat).toHaveAttribute('data-scene', 'coding')
  for (const prop of ['envelope', 'cake', 'balloons', 'notes', 'lamp']) {
    await expect(cat.locator('[data-' + prop + ']')).toBeVisible()
  }
  await expect(cat.locator('[data-hat="party"]')).toBeVisible()
  await expect(cat.locator('[data-headphones], [data-scarf], [data-hoodie]')).toHaveCount(0)
  await expect(page.locator('#activity summary')).toContainText('新春')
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
  await expect(room.locator('[data-window] [data-snow]')).toBeVisible()
  await expect(cat.locator('[data-scarf], [data-hoodie]')).toHaveCount(0)
  await expect(cat.locator('[data-headphones]')).toBeVisible()
  await expect(page.locator('#activity ul')).not.toContainText(/飘雪|Open-Meteo/)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await room.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0)
  delete headers['x-netease-track']
  headers['x-codex-working'] = '0'
  headers['x-cat-pose'] = 'nap'
  await page.clock.fastForward(5500)
  await expect(cat).toHaveAttribute('data-scene', 'nap')
  await expect(room.locator('[data-window] [data-snow]')).toBeVisible()
  await expect(cat.locator('[data-scarf], [data-hoodie]')).toHaveCount(0)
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

test('the local desk comparison leaves the production homepage intact', async ({ page }) => {
  await page.route('**/api/activity', route => route.fulfill({ json: [] }))
  await page.goto('/?desk=compare')
  await expect(page.locator('#activity [data-room]')).toBeVisible()
  await expect(page.locator('[data-version]')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: '阿橘的工作台' })).toHaveCount(0)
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
  await expect(cat).toHaveAttribute('data-scene', 'nap')
  await expect(cat.locator('[data-curled]')).toBeVisible()
  await page.clock.fastForward(2000)
  await expect(cat).toHaveAttribute('data-scene', 'nap')
  delete headers['x-cat-pose']
  headers['x-codex-working'] = '1'
  headers['x-netease-track'] = encodeURIComponent(JSON.stringify({ title: '夜曲', artist: '乐手' }))
  await page.clock.fastForward(5200)
  await expect(cat).toHaveAttribute('data-scene', 'wake')
  await expect(cat.locator('[data-lamp]')).toBeVisible()
  await expect(cat.locator('[data-headphones]')).toBeVisible()
  await expect(summary).toContainText('在用 Codex 干活')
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

test('waking starts at the sleeping head pose and never replays after sitting up', async ({ page }) => {
  const at = Date.parse('2026-03-24T15:00:00+08:00')
  await page.clock.install({ time: new Date(at) })
  await page.clock.pauseAt(new Date(at + 5000))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const headers: Record<string, string> = { 'x-codex-working': '0', 'x-cat-pose': 'nap' }
  await page.route('**/api/activity', route => route.fulfill({ headers, json: [] }))
  await page.goto('/')
  const cat = page.locator('#activity svg[data-scene]')
  const landmarks = () => cat.evaluate(el => {
    const svg = el as SVGSVGElement
    const head = svg.querySelector<SVGGElement>('[data-head]')!
    for (const animation of head.getAnimations()) {
      animation.pause()
      // Inspect the resting pose even after the short scene blend ends.
      animation.currentTime = animation instanceof CSSAnimation ? 0 : 300
    }
    const face = svg.querySelector<SVGGElement>('[data-face]')!
    const matrix = svg.getScreenCTM()!.inverse().multiply(face.getScreenCTM()!)
    return [14, 58].flatMap(y => {
      const point = new DOMPoint(32, y).matrixTransform(matrix)
      return [point.x, point.y]
    })
  })
  await expect(cat).toHaveAttribute('data-scene', 'nap')
  const asleep = await landmarks()
  headers['x-codex-working'] = '1'
  await page.clock.fastForward(5200)
  await expect(cat).toHaveAttribute('data-scene', 'wake')
  const start = await landmarks()
  start.forEach((value, i) => expect(value).toBeCloseTo(asleep[i], 1))
  headers['x-codex-working'] = '0'
  await page.clock.fastForward(15_200)
  await expect(cat).toHaveAttribute('data-scene', 'nap')
  delete headers['x-cat-pose']
  await page.clock.fastForward(5200)
  await expect(cat).not.toHaveAttribute('data-scene', 'nap')
  headers['x-codex-working'] = '1'
  await page.clock.fastForward(10_200)
  await expect(cat).toHaveAttribute('data-scene', 'coding')
  await expect(cat.locator('[data-curled]')).toHaveCount(0)
})

test('network loss and a quiet stream cannot put the cat to sleep or declare work', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-21T10:00:00+08:00') })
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
  await expect(summary).toContainText('在跑一轮测试')
  await expect(cat.locator('[data-lamp]')).toBeVisible()
  await expect(cat.locator('[data-yawn]')).toHaveCount(0)
  for (let i = 0; i < 32 && await cat.getAttribute('data-micro') !== 'yawn'; i++) await page.clock.fastForward(1000)
  await expect(cat.locator('[data-yawn]')).toHaveCount(1)
  const checks = cat.locator('[data-checklist]')
  await expect(checks).toBeVisible()
  expect(await checks.evaluate(el => el.getAnimations({ subtree: true }).some(a => a.playState === 'running'))).toBe(true)
  headers['x-codex-working'] = '1'
  headers['x-blog-writing'] = '1'
  headers['x-netease-track'] = encodeURIComponent(JSON.stringify({ title: '晴天', artist: '周杰伦' }))
  headers['x-desk-task'] = 'deploying'
  await page.clock.fastForward(6000)
  await expect(summary).toContainText('在更新博客后台')
  await expect(cat.locator('[data-yawn]')).toHaveCount(0)
  const song = summary.getByText('一边听')
  await expect(song).toHaveText('一边听 晴天 · 周杰伦')
  expect(await song.evaluate(el => el.clientHeight <= Math.ceil(parseFloat(getComputedStyle(el).lineHeight)))).toBe(true)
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
  await expect(summary).toContainText('在跑一轮测试')
  await expect(song).toHaveText('一边听 晴天 · 周杰伦')
  await expect(checks).toBeVisible()
  expect(await checks.evaluate(el => el.getAnimations({ subtree: true }))).toHaveLength(0)
  await expect(cat.locator('[data-headphones]')).toBeVisible()
  await summary.click()
  await expect(desk.locator('ul')).not.toContainText(/在跑一轮测试|在更新博客后台/)
  headers['x-desk-task'] = 'unknown'
  await page.clock.fastForward(6000)
  await expect(summary).toContainText('在写博客')
  await expect(cat.locator('[data-notebook]')).toBeVisible()
  headers['x-desk-task'] = 'deploying'
  await desk.getByRole('link', { name: '查看动态时间线' }).click()
  await expect(page.getByRole('heading', { name: '动态时间线' })).toBeVisible()
  const header = page.locator('main header')
  await expect(header).toContainText('在更新博客后台')
  await expect(header).toContainText('一边听 晴天 · 周杰伦')
  await expect(header.locator('[data-deployment]')).toBeVisible()
  const history = page.locator('main ol li')
  await expect(history.first()).toBeVisible()
  const before = await history.allTextContents()
  expect(before.join('')).not.toMatch(/在跑一轮测试|在更新博客后台|一边听 晴天/)
  headers['x-desk-task'] = 'testing'
  await page.clock.fastForward(6000)
  await expect(header).toContainText('在跑一轮测试')
  await expect(header.locator('[data-checklist]')).toBeVisible()
  await expect(header.locator('[data-deployment]')).toHaveCount(0)
  await expect(header.locator('[data-headphones]')).toBeVisible()
  expect(await history.allTextContents()).toEqual(before)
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
  const writingLabel = summary.getByText('在写博客', { exact: true })
  await expect(writingLabel).toBeVisible()
  await expect(summary).toHaveAccessibleName(/阿橘和 Jay 的日常.*在写博客/)
  await expect(summary).not.toContainText('一边听')
  await expect(cat).toHaveAttribute('data-scene', 'writing')
  await expect(notebook).toBeVisible()
  await expect(cat.locator('[data-lamp]')).toBeVisible()
  expect(await notebook.evaluate(el => el.getAnimations({ subtree: true }).some(a => a.playState === 'running'))).toBe(true)
  await summary.click()
  await expect(desk.locator('ul')).not.toContainText('在写博客')
  coding = true
  music = true
  await page.clock.fastForward(6000)
  await expect(summary).toContainText('一边听 夜曲 · 琴手')
  await expect(summary).not.toContainText('阿橘和 Jay 的日常')
  await expect(writingLabel).toBeVisible()
  await expect(summary).not.toContainText('在用 Codex 干活')
  await expect(cat.locator('[data-headphones]')).toBeVisible()
  await expect(notebook).toBeVisible()
  await cat.click()
  await expect(cat).toHaveAttribute('data-mood', 'pet')
  expect(await notebook.evaluate(el => el.getAnimations({ subtree: true }).every(a => a.playState === 'paused'))).toBe(true)
  writing = false
  await page.clock.fastForward(6000)
  await expect(cat).toHaveAttribute('data-scene', 'coding')
  await expect(summary).toContainText('在用 Codex 干活')
  await expect(notebook).toHaveCount(0)
  await expect(cat.locator('[data-headphones]')).toBeVisible()
  coding = false
  await page.clock.fastForward(6000)
  await expect(cat).toHaveAttribute('data-scene', 'listening')
  await expect(summary).toContainText('在听歌')
  await expect(summary).not.toContainText('一边听')
  await expect(cat.locator('[data-lamp]')).toHaveCount(0)
  writing = true
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.fastForward(6000)
  await expect(notebook).toBeVisible()
  expect(await notebook.evaluate(el => el.getAnimations({ subtree: true }))).toHaveLength(0)
  await desk.getByRole('link', { name: '查看动态时间线' }).click()
  await expect(page.getByRole('heading', { name: '动态时间线' })).toBeVisible()
  const header = page.locator('main header')
  await expect(header).toContainText('在写博客')
  await expect(header).toContainText('一边听 夜曲 · 琴手')
  await expect(header.locator('[data-notebook]')).toBeVisible()
  await expect(page.locator('main ol').filter({ hasText: /在写博客|夜曲 · 琴手/ })).toHaveCount(0)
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
  await expect(yawn).toHaveCount(0)
  await desk.locator('summary').click()
  const lids = cat.locator('[data-lids] ellipse').first()
  const blink = () => lids.evaluate(el => el.getAnimations().some(a => a.playState === 'running' &&
    a.effect?.getTiming().iterations === Infinity))
  await expect.poll(blink).toBe(true)
  for (let i = 0; i < 32 && await cat.getAttribute('data-micro') !== 'yawn'; i++) await page.clock.fastForward(1000)
  await expect(yawn).toHaveCount(1)
  expect(await blink()).toBe(false)
  await expect(cat.locator('[data-foreleg=near]')).toHaveCSS('animation-name', 'none')
  // The simulated clock drives JS timers. Seek the CSS animation independently.
  const timing = await yawn.evaluate(el => {
    const [motion] = el.getAnimations()
    motion.pause()
    motion.currentTime = 1000
    const { delay, iterations, duration } = motion.effect!.getTiming()
    return { delay, iterations, duration }
  })
  expect(timing).toEqual({ delay: 0, iterations: 1, duration: 2250 })
  await expect(yawn).toHaveCSS('opacity', '1')
  await cat.click()
  await expect(cat).toHaveAttribute('data-mood', 'pet')
  await expect(yawn).toHaveCount(0)
  await expect(lamp).toBeVisible()
  await expect(headphones).toBeVisible()
  await page.clock.fastForward(2000)
  await expect.poll(blink).toBe(true)
  await expect(cat.locator('[data-foreleg=near]')).not.toHaveCSS('animation-name', 'none')
  // The interrupted yawn is on cooldown. Other gestures can still play.
  const gestures = new Set<string>()
  for (let i = 0; i < 40; i++) {
    await page.clock.fastForward(1000)
    const micro = await cat.getAttribute('data-micro')
    if (micro) gestures.add(micro)
  }
  expect(gestures.has('yawn')).toBe(false)
  expect(gestures.has('left') || gestures.has('right')).toBe(true)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(yawn).toHaveCount(0)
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

test('a work stretch keeps both paws grounded, raises the back, bows and resumes the same task', async ({ page }) => {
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
  const pose = await cat.evaluate(svg => {
    const animations = svg.getAnimations({ subtree: true })
    function at(time: number) {
      for (const animation of animations) {
        animation.pause()
        animation.currentTime = time
      }
      const paws = Array.from(svg.querySelectorAll('[data-paw]')).map(paw => {
        const box = paw.getBoundingClientRect()
        return { x: box.x, y: box.bottom }
      })
      const back = svg.querySelector('[data-back]')!.getBoundingClientRect().top
      const chin = svg.querySelector('[data-head] ellipse')!.getBoundingClientRect().bottom
      return { paws, back, chin }
    }
    return { start: at(0), midway: at(2700), finish: at(6000) }
  })
  expect(pose.start.paws).toHaveLength(2)
  for (const [index, paw] of pose.start.paws.entries()) {
    expect(pose.midway.paws[index].x).toBeGreaterThan(paw.x + 3)
    expect(pose.midway.paws[index].y).toBeCloseTo(paw.y, 1)
    expect(pose.finish.paws[index].x).toBeCloseTo(paw.x, 1)
  }
  expect(pose.midway.back).toBeLessThan(pose.start.back - 4)
  expect(pose.midway.chin).toBeGreaterThan(pose.start.chin + 2)
  await page.clock.fastForward(6200)
  await expect(arms).toHaveCount(0)
  await page.clock.fastForward(6000)
  await expect(arms).toHaveCount(0)
  await expect(cat).toHaveAttribute('data-scene', 'coding')
  await expect(cat.locator('[data-notes="work"]')).toBeVisible()
  await expect(desk.locator('summary')).toContainText('在用 Codex 干活')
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

test('music follows work and play into the timeline header without changing history', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 660 })
  await page.clock.install({ time: new Date('2026-12-21T10:00:00+08:00') })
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
  await expect(summary).toContainText('在听歌')
  await expect(summary).not.toContainText('一边听')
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
  await summary.click()
  working = true
  track = second
  await page.clock.fastForward(6000)
  await expect(summary).toContainText('在用 Codex 干活')
  await expect(summary).toContainText(`一边听 ${second.title} · ${second.artist}`)
  const song = summary.getByText('一边听')
  await expect(song).toBeVisible()
  expect(await song.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true)
  await summary.click()
  await expect.poll(() => song.evaluate(el => el.scrollHeight <= el.clientHeight)).toBe(true)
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
  await expect(summary).not.toContainText('一边听')
  await expect(summary).toHaveAccessibleName(/阿橘和 Jay 的日常.*在用 Codex 干活/)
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
  const header = page.locator('main header')
  await expect(header).toContainText('在听歌')
  await expect(header).toContainText(first.title)
  await expect(header).toContainText(first.artist)
  await expect(header.locator('[data-headphones]')).toBeVisible()
  await page.getByRole('navigation', { name: '动态来源' }).getByText('文章').click()
  const history = page.locator('main ol li')
  await expect(history.first()).toBeVisible()
  const before = await history.allTextContents()
  expect(before.join('')).not.toContain(first.title)
  working = true
  track = second
  await page.clock.fastForward(6000)
  await expect(header).toContainText('在用 Codex 干活')
  await expect(header).toContainText(`一边听 ${second.title} · ${second.artist}`)
  await expect(header.locator('[data-notes="work"]')).toBeVisible()
  expect(await header.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  expect(await header.getByText('一边听').evaluate(el => el.scrollHeight <= el.clientHeight)).toBe(true)
  working = false
  track = undefined
  await page.clock.fastForward(6000)
  await expect(header).toContainText('阿橘和 Jay 的日常')
  await expect(header).not.toContainText(second.title)
  await expect(header.locator('[data-headphones]')).toHaveCount(0)
  await expect(header.locator('[data-scene="reading"]')).toBeVisible()
  await expect(page).toHaveURL(/\/activity\/\?source=articles$/)
  expect(await history.allTextContents()).toEqual(before)
})

test('the desk follows the newest event, with live coding taking priority', async ({ page }) => {
  const monday = new Date()
  monday.setUTCDate(monday.getUTCDate() + (8 - monday.getUTCDay()) % 7 + 7)
  monday.setUTCHours(4, 0, 0, 0)
  await page.clock.install({ time: monday })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  let kind = ''
  let working = false
  await page.route('**/api/activity', route => route.fulfill({
    headers: { 'x-codex-working': working ? '1' : '0' },
    json: kind ? [{ kind, repo: 'DeskDemo', at: monday.getTime() - 1000 }] : [],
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

async function greetingIn(bubble: Locator, mood: CatMood) {
  await expect(bubble).not.toBeEmpty()
  const text = await bubble.innerText()
  const line = catMoods[mood].lines.find(option => option.text === text)
  if (!line) throw new Error(`Expected a ${mood} greeting, got “${text}”`)
  return line
}

test('return visits alternate a milestone and rain, giving a new milestone or day the first turn', async ({ page }) => {
  let at = Date.parse('2026-06-24T15:30:00+08:00')
  await page.clock.install({ time: new Date(at) })
  await page.clock.pauseAt(new Date(at + 1000))
  let milestone = 'music5'
  await page.route('**/api/activity', route => route.fulfill({
    headers: { 'x-codex-working': '1', 'x-cat-daily-mood': milestone }, json: [],
  }))
  await page.route('**/api/desk-weather', route => route.fulfill({
    json: { sky: 'rain', at, daylight: true, celsius: 25, stale: false },
  }))
  const desk = page.locator('#activity')
  const bubble = desk.getByRole('status')
  async function visit(wait = 5200) {
    await page.goto('/')
    await expect(desk.locator('svg[data-scene=coding] [data-room]')).toHaveAttribute('data-weather', 'rain')
    await page.clock.fastForward(wait)
  }

  await visit(4200)
  await expect(bubble).toBeEmpty()
  await visit()
  const first = await greetingIn(bubble, 'music5')
  await visit()
  await greetingIn(bubble, 'rain')
  await page.clock.fastForward(35_000)
  await expect(bubble).toBeEmpty()
  await visit()
  expect((await greetingIn(bubble, 'music5')).text).not.toBe(first.text)
  milestone = 'work2'
  await visit()
  await greetingIn(bubble, 'work2')
  at += 86_400_000
  await page.clock.fastForward(86_400_000)
  await visit()
  await greetingIn(bubble, 'work2')
  expect(await page.evaluate(() => localStorage.getItem('jay-desk-cat-v1'))).toBeNull()
})

test('three rainy visits tell three different stories, then start another round without a repeat', async ({ page }) => {
  const at = Date.parse('2026-06-24T15:30:00+08:00')
  await page.clock.install({ time: new Date(at) })
  await page.clock.pauseAt(new Date(at + 1000))
  await page.route('**/api/activity', route => route.fulfill({ headers: { 'x-codex-working': '1' }, json: [] }))
  await page.route('**/api/desk-weather', route => route.fulfill({
    json: { sky: 'rain', at, daylight: true, celsius: 25, stale: false },
  }))
  await page.route('**/api/desk-cat/interact', route => route.fulfill({ json: {} }))
  const desk = page.locator('#activity')
  const bubble = desk.getByRole('status')
  const stories: string[] = []
  for (let i = 0; i < 4; i++) {
    await page.goto('/')
    await expect(desk.locator('svg[data-scene=coding] [data-room]')).toHaveAttribute('data-weather', 'rain')
    await page.clock.fastForward(5200)
    const line = await greetingIn(bubble, 'rain')
    stories.push(line.text)
    await page.clock.fastForward(4100)
    await desk.getByRole('button', { name: '给阿橘一条小鱼干' }).click()
    await expect(bubble).toHaveText(line.feed)
  }
  expect(new Set(stories.slice(0, 3)).size).toBe(3)
  expect(stories[3]).not.toBe(stories[2])
})

test('private greetings leave no saved rotation and an expired invitation gets an ordinary reply', async ({ page }) => {
  const at = Date.parse('2026-06-24T15:30:00+08:00')
  await page.clock.install({ time: new Date(at) })
  await page.clock.pauseAt(new Date(at + 1000))
  await page.addInitScript(() => sessionStorage.setItem('jay-ai-private', '1'))
  await page.route('**/api/activity', route => route.fulfill({
    headers: { 'x-codex-working': '1', 'x-cat-daily-mood': 'work5' }, json: [],
  }))
  await page.goto('/')
  const desk = page.locator('#activity')
  const bubble = desk.getByRole('status')
  await expect(desk.locator('summary')).toContainText('在用 Codex 干活')
  await page.clock.fastForward(5200)
  await greetingIn(bubble, 'work5')
  await page.clock.fastForward(12_100)
  await desk.getByRole('button', { name: '给阿橘一条小鱼干' }).click()
  await expect(bubble).toHaveText('啊呜，好香！')
  expect(await page.evaluate(() => localStorage.getItem('jay-desk-lines-v1'))).toBeNull()
})

test('later visitors hear one earned mood before any ordinary hints, even after work ends', async ({ page }) => {
  const at = Date.parse('2030-01-07T14:00:00+08:00')
  await page.clock.install({ time: new Date(at) })
  await page.clock.pauseAt(new Date(at + 1000))
  await page.setViewportSize({ width: 320, height: 700 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  let milestone = 'work2'
  let writes = 0
  await page.route('**/api/activity', route => route.fulfill({
    headers: { 'x-codex-working': '0', 'x-cat-daily-mood': milestone },
    json: [{ kind: 'created', repo: 'DeskDemo', at: at - 1000 }],
  }))
  await page.route('**/api/desk-cat/interact', route => { writes++; return route.fulfill({ json: {} }) })
  const desk = page.locator('#activity')
  const bubble = desk.getByRole('status')
  const summary = desk.locator('summary')
  await page.goto('/')
  await expect(summary).toContainText('DeskDemo')
  await page.clock.fastForward(4100)
  await expect(bubble).toBeEmpty()
  await page.clock.fastForward(1000)
  await expect(bubble).toContainText('2 小时')
  await expect(bubble).toBeInViewport({ ratio: 1 })
  await expect(desk.locator('summary')).not.toContainText('2 小时')
  await page.clock.fastForward(4100)
  await expect(bubble).toBeEmpty()
  milestone = 'work5'
  await Promise.all([page.waitForResponse('**/api/activity'), page.clock.fastForward(1100)])
  await page.clock.fastForward(5200)
  await expect(bubble).toBeEmpty()
  await page.clock.fastForward(30_000)
  await expect(bubble).toBeEmpty()
  expect(writes).toBe(0)
  expect(await page.evaluate(() => localStorage.getItem('jay-desk-cat-v1'))).toBeNull()

  await page.reload()
  await expect(summary).toContainText('DeskDemo')
  await summary.click()
  await expect(summary).toContainText('收起动态')
  await page.clock.fastForward(9000)
  await expect(bubble).toBeEmpty()
  await summary.click()
  await expect(summary).toContainText('最近动态')
  await page.clock.fastForward(5200)
  await expect(bubble).toContainText('5 小时')
  const line = await greetingIn(bubble, 'work5')
  await desk.getByRole('button', { name: '给阿橘一条小鱼干' }).click()
  await expect(bubble).toHaveText(line.feed)
  await expect(bubble).not.toContainText('工钱')
  await expect(desk.locator('svg[data-scene]')).toHaveAttribute('data-mood', 'feed')
  await page.clock.fastForward(31_000)
  await expect(bubble).toBeEmpty()
  expect(writes).toBe(1)
})

test('music beats the late-night hint and a stroke answers the song before showing the count', async ({ page }) => {
  const at = Date.parse('2026-12-21T01:00:00+08:00')
  await page.clock.install({ time: new Date(at) })
  await page.clock.pauseAt(new Date(at + 1000))
  const song = encodeURIComponent(JSON.stringify({ title: '晚安', artist: '甲' }))
  await page.route('**/api/activity', route => route.fulfill({
    headers: { 'x-codex-working': '1', 'x-netease-track': song, 'x-cat-daily-mood': 'music5' }, json: [],
  }))
  await page.route('**/api/desk-cat/interact', route => route.fulfill({ json: { action: 'pet', count: 18, firstTime: true } }))
  await page.goto('/')
  const desk = page.locator('#activity')
  const bubble = desk.getByRole('status')
  await expect(desk.locator('summary')).toContainText('晚安')
  await page.clock.fastForward(5200)
  await expect(bubble).toContainText('5 首')
  const line = await greetingIn(bubble, 'music5')
  await expect(desk.locator('summary')).toContainText('在用 Codex 干活')
  await page.clock.fastForward(4100)
  await expect(bubble).toBeEmpty()
  await Promise.all([page.waitForResponse('**/api/desk-cat/interact'), desk.getByRole('button', { name: '摸一摸阿橘' }).click()])
  await expect(bubble).toHaveText(line.pet)
  await page.clock.fastForward(1800)
  await expect(bubble).toHaveText(line.pet)
  await page.clock.fastForward(1000)
  await expect(bubble).toHaveText('你是第 18 个摸摸我的人噢～')
})

test('on a makeup Sunday the keyboard duet waits for coding and keeps both paws and tail moving', async ({ page }) => {
  const at = Date.parse('2026-09-20T15:30:00+08:00')
  await page.clock.install({ time: new Date(at) })
  await page.clock.pauseAt(new Date(at + 1000))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const song = encodeURIComponent(JSON.stringify({ title: '晴天', artist: '周杰伦' }))
  let writing = true
  await page.route('**/api/activity', route => route.fulfill({
    headers: { 'x-codex-working': '1', 'x-netease-track': song, ...(writing ? { 'x-blog-writing': '1' } : {}) },
    json: [],
  }))
  await page.route('**/api/desk-weather', route => route.fulfill({ status: 204 }))
  await page.route('**/api/desk-cat/interact', route => route.fulfill({ json: {} }))
  await page.goto('/')
  const desk = page.locator('#activity')
  const bubble = desk.getByRole('status')
  await expect(desk.locator('summary')).toContainText('在写博客')
  await Promise.all([page.waitForResponse('**/api/activity'), page.clock.fastForward(5200)])
  await expect(bubble).toBeEmpty()

  writing = false
  await page.clock.fastForward(5100)
  const cat = desk.locator('svg[data-scene=coding]')
  await expect(cat.locator('[data-notes]')).toHaveAttribute('data-notes', 'work')
  await page.clock.fastForward(5200)
  const line = await greetingIn(bubble, 'codingMusic')
  await expect(bubble).toBeInViewport({ ratio: 1 })
  for (const part of ['[data-foreleg=near]', '[data-foreleg=far]', '[data-tail]']) {
    expect(await cat.locator(part).evaluate(el => el.getAnimations().some(a => a.playState === 'running'))).toBe(true)
  }
  await desk.getByRole('button', { name: '给阿橘一条小鱼干' }).click()
  await expect(bubble).toHaveText(line.feed)
})

test('working on a rainy weekend pairs one line with a window glance, or a head tilt when dry', async ({ page }) => {
  const at = Date.parse('2026-06-27T15:30:00+08:00')
  await page.clock.install({ time: new Date(at) })
  await page.clock.pauseAt(new Date(at + 5000))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  let sky = 'rain'
  await page.route('**/api/activity', route => route.fulfill({ headers: { 'x-codex-working': '1' }, json: [] }))
  await page.route('**/api/desk-weather', route => route.fulfill({ json: { sky, at, daylight: true, celsius: 25, stale: false } }))
  await page.route('**/api/desk-cat/interact', route => route.fulfill({ json: {} }))
  const desk = page.locator('#activity')
  const cat = desk.locator('svg[data-scene=coding]')
  const face = cat.locator('[data-face]')
  const bubble = desk.getByRole('status')
  await page.goto('/')
  await expect(cat.locator('[data-room]')).toHaveAttribute('data-weather', 'rain')
  await page.clock.fastForward(5200)
  await greetingIn(bubble, 'rain')
  await expect(face).toHaveAttribute('data-reaction', 'window')
  await expect.poll(() => face.evaluate(el => parseFloat(getComputedStyle(el).rotate))).toBeLessThan(-8)
  await page.clock.fastForward(4200)
  await expect(bubble).toBeEmpty()
  await page.clock.fastForward(31_000)
  await expect(bubble).toBeEmpty()

  sky = 'clear'
  await page.reload()
  await expect(cat.locator('[data-room]')).toHaveAttribute('data-weather', 'clear')
  await page.clock.fastForward(5200)
  const line = await greetingIn(bubble, 'weekend')
  await expect.poll(() => face.evaluate(el => parseFloat(getComputedStyle(el).rotate))).toBeGreaterThan(6)
  await desk.getByRole('button', { name: '摸摸阿橘的头' }).click()
  await expect(bubble).toHaveText(line.pet)
  await expect(cat).not.toHaveAttribute('data-hint')
})

test('a rainy night at work gets one sleepy line and one yawn, with text alone for reduced motion', async ({ page }) => {
  const at = Date.parse('2026-06-27T01:00:00+08:00')
  await page.clock.install({ time: new Date(at) })
  await page.clock.pauseAt(new Date(at + 5000))
  await page.route('**/api/activity', route => route.fulfill({ headers: { 'x-codex-working': '1' }, json: [] }))
  await page.route('**/api/desk-weather', route => route.fulfill({ json: { sky: 'storm', at, daylight: false, celsius: 24, stale: false } }))
  const cat = page.locator('#activity svg[data-scene=coding]')
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    await page.emulateMedia({ reducedMotion })
    await page.goto('/')
    await expect(cat.locator('[data-room]')).toHaveAttribute('data-weather', 'storm')
    await page.clock.fastForward(5200)
    await expect(page.locator('#activity').getByRole('status')).toHaveText(/我都困了|闭一只眼|眯一会儿|眨眼有点长/)
    await expect(cat.locator('[data-yawn]')).toHaveCount(reducedMotion === 'reduce' ? 0 : 1)
    await page.clock.fastForward(2400)
    await expect(cat.locator('[data-yawn]')).toHaveCount(0)
  }
})

test('coding or listening alone on a makeup Sunday keeps the desk quiet', async ({ page }) => {
  const at = Date.parse('2026-09-20T12:00:00+08:00')
  await page.clock.install({ time: new Date(at) })
  await page.clock.pauseAt(new Date(at + 5000))
  let working = true
  const song = encodeURIComponent(JSON.stringify({ title: '听雨', artist: '甲' }))
  await page.route('**/api/activity', route => route.fulfill({
    headers: { 'x-codex-working': working ? '1' : '0', ...(working ? {} : { 'x-netease-track': song }) }, json: [],
  }))
  await page.route('**/api/desk-weather', route => route.fulfill({
    json: { sky: working ? 'clear' : 'drizzle', at, daylight: true, celsius: 24, stale: false },
  }))
  for (const scene of ['coding', 'listening']) {
    await page.goto('/')
    await expect(page.locator('#activity svg[data-scene=' + scene + '] [data-room]')).toHaveAttribute('data-weather', working ? 'clear' : 'drizzle')
    await page.clock.fastForward(5200)
    await expect(page.locator('#activity').getByRole('status')).toBeEmpty()
    working = false
  }
})

test('the desk invites twice without writing data, then leaves the visitor alone', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-21T10:00:00+08:00') })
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
  await expect(bubble).toBeEmpty()
  await page.clock.fastForward(10_000)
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
  await expect(desk.locator('summary')).toContainText('在用 Codex 干活')
  const bounds = await food.boundingBox()
  if (!bounds) throw new Error('Missing feed button')
  const start = await cat.evaluate(svg => {
    const el = svg.querySelector('[data-fish]')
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
