// Run after both builds. Intercept both origins before navigation so the tests never reach
// the personal service, a developer's browser profile, or a live blog.
import assert from 'node:assert/strict'
import { resolve, sep } from 'node:path'
import { chromium, expect } from '@playwright/test'
import { learningLinks, projectPathFor, blindPathFor } from '../shared/ai/learningLinks.ts'

const blog = 'http://127.0.0.1:5173'
const learn = 'http://127.0.0.1:5190'
const publicBlog = 'https://jayzou.me'
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL })
try {
  for (const width of [1280, 360]) {
    const page = await browser.newPage({ viewport: { width, height: 800 }, serviceWorkers: 'block' })
    page.setDefaultTimeout(8000)
    const failures = []
    page.on('pageerror', error => failures.push(error.message))
    await page.route('**/*', async route => {
      const request = route.request()
      const { origin, pathname } = new URL(request.url())
      if (![blog, learn, publicBlog].includes(origin) || request.method() !== 'GET' ||
          (origin === learn && pathname.startsWith('/api/'))) {
        failures.push('Unexpected request ' + origin + pathname)
        return route.abort()
      }
      if (request.isNavigationRequest()) {
        const referer = await request.headerValue('referer')
        if (referer && new URL(referer).origin !== origin) failures.push('Cross-site referrer ' + pathname)
      }
      const root = resolve(origin === learn ? 'build/learn' : 'dist')
      const path = resolve(root, '.' + pathname, pathname.endsWith('/') ? 'index.html' : '')
      if (!path.startsWith(root + sep)) return route.abort()
      await route.fulfill({ path }).catch(() => route.fulfill({ status: 404, body: '' }))
    })
    for (const [name, { article, lesson, task, question }] of Object.entries(learningLinks)) {
      const source = article.split('#')[0]
      await page.goto(blog + source + '?private=sample')
      await expect(page.locator('#root[data-hydrated]')).toBeAttached()
      if (name === 'versions') await page.getByText('核对引用 [1]', { exact: true }).first().click()
      if (['rewrite', 'filter', 'ranking'].includes(name)) await page.getByRole('button', { name: /增强实验/ }).click()
      if (name === 'diagnosis' || name === 'metrics') {
        await page.getByRole('button', { name: /答案怎么验证/ }).click()
        await page.getByRole('button', { name: /真实评测/ }).click()
      }
      const group = page.locator('[data-learning="' + name + '"]')
      const project = task && projectPathFor(task)
      const practice = question && blindPathFor(question)
      for (const path of [lesson, project, practice].filter(Boolean))
        await expect(group.locator('a[href="' + learn + path + '"]')).toBeVisible()
      await group.locator('a').first().click()
      await expect(page).toHaveURL(learn + lesson)
      await expect(page.locator('meta[name="learn-mode"]')).toHaveCount(0)
      await expect(page.locator('a[href="' + blog + article + '"]').first()).toBeVisible()
      if (project) {
        await page.locator('a[href="' + project + '"]').first().click()
        await expect(page).toHaveURL(learn + project)
        await expect(page.locator('a[href="' + blog + article + '"]').first()).toBeVisible()
      }
      if (practice) {
        const scope = '[data-scope="' + question + '"]'
        await page.locator(scope + ' a[href="' + practice + '"]').click()
        await expect(page).toHaveURL(learn + practice)
        const card = page.locator('.answer-card')
        await page.getByLabel('本次闭卷回答').fill('isolated-test-answer')
        await expect(card.locator('.practice-scope')).toHaveCount(0)
        await page.getByRole('button', { name: '对照答案' }).click()
        await expect(card.locator(scope)).toBeVisible()
        await expect(card.locator('a[href="' + lesson + '"]').first()).toBeVisible()
        await expect(card.locator('a[href="' + project + '"]').first()).toBeVisible()
        await card.getByRole('link', { name: '回到博客原文' }).click()
      } else {
        await page.locator('a[href="' + blog + article + '"]').first().click()
      }
      await expect(page).toHaveURL(blog + article)
      await expect(page.locator('#root[data-hydrated]')).toBeAttached()
      if (article.includes('#') && !article.includes('#rag=')) {
        await expect(page.locator('#' + article.split('#')[1])).toBeVisible()
      }
      const stored = await page.evaluate(() => Object.keys(globalThis.localStorage))
      assert(!stored.some(k => k.startsWith('jay.practice.') || k.startsWith('jay.studio.') || k.startsWith('jay.learn.')))
      console.log('PASS', width, name, ['article', 'lesson', task && 'task', question && 'blind practice', 'article'].filter(Boolean).join(' → '))
    }
    for (const route of [learningLinks.stream, learningLinks.loop, learningLinks.client, learningLinks.adapter]) {
      await page.goto(publicBlog + route.article)
      await expect(page.locator('#root[data-hydrated]')).toBeAttached()
      await expect(page.locator('a[href*="127.0.0.1:5190"]')).toHaveCount(0)
    }
    assert.deepEqual(failures, [])
    await page.close()
  }
} finally {
  await browser.close()
}
