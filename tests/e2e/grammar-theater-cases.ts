import { test, expect } from './fixtures'

const category = '/posts/english/grammar-theater/'

interface Route {
  opening: string
  evidence: string
  wrong: string
  hint: string
  correct: string
  result: string
  sentence?: string
}

interface Episode {
  name: string
  path: string
  routes: readonly [Route, Route]
  next: string
  practice: string
  answer: string
  ending: string
  screenshot?: string
  slider?: { name: string; full: string; reduced: string; alternative: string; alternativeFull: string }
}

export function testGrammarTheaterEpisode(episode: Episode) {
  test(`${episode.name}的两条路线可以续读，也能直接读完`, async ({ page, isMobile }, testInfo) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto(`${category}${episode.path}/`)
    await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true')

    const interactive = page.getByRole('button', { name: '交互阅读' })
    const direct = page.getByRole('button', { name: '直接阅读' })
    const evidence = page.locator('[data-lesson-beat="evidence"]')
    const result = page.locator('[data-lesson-beat="result"]')
    const ending = page.getByRole('heading', { name: episode.ending })

    for (const [index, route] of episode.routes.entries()) {
      const other = episode.routes[index === 0 ? 1 : 0]
      if (index > 0) {
        await page.getByRole('button', { name: '从头来过' }).click()
        await page.emulateMedia({ reducedMotion: 'reduce' })
      }

      await expect(interactive).toHaveAttribute('aria-pressed', 'true')
      await expect(evidence).toBeHidden()
      const opening = page.getByRole('button', { name: route.opening, exact: true })
      if (isMobile) await opening.tap()
      else {
        await opening.focus()
        await page.keyboard.press('Enter')
      }
      await expect(evidence).toBeFocused()
      await expect(evidence).toBeInViewport()
      await expect(evidence.locator(':scope > .content-reveal-body')).toHaveCSS(
        'animation-name', index === 0 ? 'reveal-content' : 'none',
      )
      await expect(evidence.getByText(route.evidence, { exact: true })).toBeVisible()
      await expect(evidence.getByText(other.evidence, { exact: true })).toBeHidden()
      await expect(result).toBeHidden()

      if (index === 0 && episode.screenshot) {
        await evidence.screenshot({ path: testInfo.outputPath(episode.screenshot), animations: 'disabled' })
      }
      await evidence.getByRole('button', { name: route.wrong, exact: true }).click()
      await expect(evidence.getByRole('status')).toContainText(route.hint)
      await expect(result).toBeHidden()
      await evidence.getByRole('button', { name: route.correct, exact: true }).click()
      await expect(result.getByText(route.result, { exact: true })).toBeVisible()
      await expect(result.getByText(other.result, { exact: true })).toBeHidden()
      await expect(ending).toBeHidden()

      if (index === 0) {
        await page.reload()
        await expect(interactive).toHaveAttribute('aria-pressed', 'true')
        await expect(result.getByText(route.result, { exact: true })).toBeVisible()
        await expect(result.getByText(other.result, { exact: true })).toBeHidden()
      }
    }

    await direct.click()
    for (const route of episode.routes) {
      await expect(evidence.getByText(route.evidence, { exact: true })).toBeVisible()
      await expect(result.getByText(route.result, { exact: true })).toBeVisible()
      if (route.sentence) {
        await expect(evidence.getByText(route.sentence, { exact: true })).toBeVisible()
        await expect(evidence.getByRole('button', { name: route.correct, exact: true })).toBeHidden()
      }
    }
    await expect(ending).toBeVisible()
    await expect(evidence.getByRole('button', { name: '查看推导' })).toBeHidden()
    await interactive.click()
    await expect(result.getByText(episode.routes[1].result, { exact: true })).toBeVisible()
    await expect(result.getByText(episode.routes[0].result, { exact: true })).toBeHidden()
    await expect(ending).toBeHidden()

    await page.getByRole('button', { name: episode.next, exact: true }).click()
    if (episode.slider) {
      const { name, full, reduced, alternative, alternativeFull } = episode.slider
      const panel = page.getByRole('region', { name, exact: true })
      const range = panel.getByRole('slider', { name: '还原步骤' })
      await expect(panel.getByText(full, { exact: true })).toBeVisible()
      await panel.getByRole('button', { name: '下一步', exact: true }).click()
      await expect(panel.getByText(reduced, { exact: true })).toBeVisible()
      await panel.getByRole('button', { name: '上一步', exact: true }).click()
      await expect(panel.getByText(full, { exact: true })).toBeVisible()
      if (!isMobile) {
        await range.press('End')
        await expect(panel.getByText(reduced, { exact: true })).toBeVisible()
      }
      await panel.getByRole('button', { name: alternative, exact: true }).click()
      await expect(panel.getByText(alternativeFull, { exact: true })).toBeVisible()
      await panel.screenshot({ path: testInfo.outputPath('reduction-slider.png'), animations: 'disabled' })
    }
    await page.getByRole('button', { name: episode.practice, exact: true }).click()
    await page.getByRole('button', { name: episode.answer, exact: true }).click()
    await expect(ending).toBeVisible()
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
  })
}
