import { test, expect } from './fixtures'

test.use({ reducedMotion: 'reduce' })

test('lesson maps keep the close control reachable on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 420 })
  for (const [path, title] of [
    ['js_core', '一个赞里的 JavaScript'],
    ['vue', 'Vue 全景图'],
    ['frontend/rendering', '浏览器全景图'],
    ['design_patterns', '设计模式全景图'],
    ['algorithm/array', '算法全景图'],
  ]) {
    await page.goto('/posts/' + path + '/')
    const trigger = page.getByRole('button', { name: path === 'js_core' ? '拆解点赞' : '全景图', exact: true })
    if (path === 'js_core') {
      await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')
      await expect(trigger).toBeHidden()
      await page.locator('#heading-23').evaluate(heading => heading.scrollIntoView())
    }
    await trigger.click()
    const dialog = page.getByRole('dialog', { name: title })
    const close = dialog.getByRole('button', { name: '关闭全景图' })
    await expect(close).toBeFocused()
    const content = dialog.locator('.map-content')
    expect(await content.evaluate(el => el.scrollWidth - el.clientWidth), title).toBeLessThanOrEqual(1)
    await content.evaluate(el => el.scrollTop = el.scrollHeight)
    await expect(close).toBeInViewport({ ratio: 1 })
    await close.click()
    await expect(dialog).toBeHidden()
    await expect(trigger).toBeFocused()
  }
})

test('a map pauses the lesson while keyboard navigation and seeking remain available', async ({ page, isMobile }) => {
  await page.goto('/posts/vue/#heading-8')
  const replay = page.getByRole('region', { name: '一次点击的完整回放' })
  const play = replay.getByRole('button', { name: '播放', exact: true })
  await play.click()
  await expect(replay.getByRole('button', { name: '暂停' })).toBeVisible()
  const trigger = page.getByRole('button', { name: isMobile ? /^全景图$/ : /^Vue 全景图/ })
  await trigger.click()
  await expect(page.getByRole('dialog', { name: 'Vue 全景图' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  await expect(play).toBeVisible()
  const slider = replay.getByRole('slider', { name: '回放位置' })
  await slider.press('End')
  await expect(replay.getByRole('button', { name: '重播' })).toBeVisible()
  await slider.press('Home')
  await expect(replay.getByRole('button', { name: '上一步' })).toBeDisabled()
  await play.click()
  await slider.press('ArrowRight')
  await expect(play).toBeVisible()
})
