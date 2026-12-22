import { expect, test } from '@playwright/test'
import { checkPublicLinks, learningLinks, publicPaths } from '../../shared/ai/learningLinks'
import { learnOrigin } from '../../src/lib/learnOrigin'
import { decodeView, encodeView } from '../../src/lib/ragView'
import { decodeView as agentView } from '../../src/lib/agentView'

test('跨站入口只允许公开目标和可信配置，保留本机回退', () => {
  expect(learnOrigin('localhost')).toBe('http://127.0.0.1:5190')
  expect(learnOrigin('127.0.0.1','https://learn.example/')).toBe('https://learn.example')
  expect(learnOrigin('jayzou.me','https://learn.example:444/')).toBe('https://learn.example:444')
  expect(learnOrigin('www.jayzou.me')).toBe('https://learn.jayzou.me')
  expect(learnOrigin('jayzou.me')).toBe('https://learn.jayzou.me')
  expect(learnOrigin('preview.jayzou.me')).toBe('')
  expect(learnOrigin('jayzou.me.invalid')).toBe('')
  for (const value of ['http://bad.test','https://127.1','https://localhost:5190','https://bad:99999',
    'https://bad.test/?answer=x','https://name@host.test','//other.test']) {
    expect(learnOrigin('jayzou.me', value)).toBe('')
  }
  const { stream, diagnosis } = learningLinks
  for (const changes of [{ article: '//other.test' }, { lesson: stream.lesson + '?id=mine' },
    { question: 'mine&answer=test' }, { task: '../other' }]) {
    expect(() => checkPublicLinks([{ ...stream, ...changes }])).toThrow()
  }
  expect(() => checkPublicLinks([stream, stream])).toThrow()
  const hash = diagnosis.article.slice(diagnosis.article.indexOf('#'))
  const view = decodeView(hash)
  expect(view).toMatchObject({ path: 'verify', node: 'diagnose' })
  expect(view && encodeView(view)).toBe(hash)
  expect(agentView(new URL(learningLinks.loop.article, 'https://jayzou.me').hash)).toMatchObject({ path: 'loop', node: 'pair' })
  expect(agentView(new URL(learningLinks.read.article, 'https://jayzou.me').hash)).toMatchObject({ path: 'mcp', node: 'choose' })
})

test('保留文章的既有入口，链接不复制页面参数也不请求个人服务', async ({ page }) => {
  const requests: string[] = []
  page.on('request', r => { if (new URL(r.url()).port === '5190') requests.push(r.url()) })
  const routes = [...new Set(publicPaths.map(r => r.article.split('#')[0]))]
  for (const path of routes) {
    await page.goto(path + '?answer=not-for-sharing&subject=private')
    await expect(page.locator('#root')).toHaveAttribute('data-hydrated','true')
    const links = page.locator('[data-learning] a')
    const expected = publicPaths.filter(r => r.article.split('#')[0] === path)
    if (path === '/posts/ai/rag-knowledge-base/') {
      await page.getByRole('button', { name: /答案怎么验证/ }).click()
      await page.getByRole('button', { name: /真实评测/ }).click()
      await expect(page.locator('[data-learning="diagnosis"] a').first()).toHaveAttribute('href', /verify\/#diagnose$/)
      await expect(page.locator('[data-learning="metrics"] a').first()).toHaveAttribute('href', /metrics\/$/)
      await page.getByRole('button', { name: /答案怎么产生/ }).click()
      await page.getByRole('button', { name: /增强实验/ }).click()
    }
    await expect(links.first()).toBeAttached()
    const urls = await links.evaluateAll(nodes => nodes.map(n => n.getAttribute('href')))
    for (const key of ['loop', 'read', 'report', 'checkpoint', 'review', 'hosts', 'client', 'adapter', 'terminal', 'generation'] as const) {
      const row = learningLinks[key]
      if (row.article.split('#')[0] !== path) continue
      const group = page.locator('[data-learning="' + key + '"]')
      await expect(group.getByRole('link')).toHaveCount(3)
      await expect(group.getByRole('link', { name: /^(主实作|辅助实作) · .+/ })).toHaveAttribute('href', new RegExp('lesson=' + row.task + '$'))
      await expect(group.getByText('闭卷练习')).toHaveAttribute('href', new RegExp('id=' + row.question + '&mode=blind$'))
    }
    if (path === '/posts/ai/rag-knowledge-base/') {
      const filter = page.locator('[data-learning="filter"]')
      await expect(filter.getByText('辅助实作 · 按名次融合与回退')).toBeVisible()
      await expect(filter.getByText('闭卷练习 · 阈值误筛')).toHaveAttribute('href', /id=rag-score-boundary&mode=blind$/)
      await expect(page.locator('[data-learning="ranking"]').getByText('闭卷练习 · 同池重排')).toHaveAttribute('href', /id=rag-frozen-ranking&mode=blind$/)
    }
    for (const url of urls) {
      expect(url).not.toMatch(/private|answer=|subject=/)
      expect(url).toMatch(/^(http:\/\/127\.0\.0\.1:5190|https:\/\/[\w.-]+(:\d+)?)\//)
    }
    for (const row of expected.filter(r => r !== learningLinks.diagnosis && r !== learningLinks.metrics))
      expect(urls.some(u => u?.endsWith(row.lesson)),row.lesson).toBe(true)
    await expect(page.locator('[data-learning] a:not([rel="noreferrer"])')).toHaveCount(0)
  }
  expect(requests).toEqual([])
})
