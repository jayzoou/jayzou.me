import { expect, test } from '@playwright/test'
import { documentKey, planned, planKey, timetable } from '../src/practice/plan'
import { offline } from '../src/practice/store'

const bank = offline(true).questions
const source = '| [S07](#s07) | 12/22 | [Day 45](../Day45-详细学习方案.md) | 核验答案 | 9 |'
const review = '| [S07](./执行表.md#s07) | 旧引用还有效吗？ | 12/23、12/25、12/29 | 私人答案 | 私人复盘 |'

test('执行表核对双向编号，复习表与用户答案隔离，冲突时不猜测', () => {
  const data = timetable(source, review)
  expect(data.sprints[0]).toMatchObject({ id: 'S07', days: ['Day45'], review: '12/23、12/25、12/29' })
  expect(JSON.stringify(data)).not.toContain('私人')
  expect(timetable(source + '\n' + source, review).sprints).toHaveLength(0)
  expect(timetable(source.replace('Day 45', 'Day 44'), review).sprints).toHaveLength(0)
  expect(timetable(source, review + '\n' + review).sprints[0].review).toBeUndefined()
  expect(planKey('Day 4 SSE 流式解析')).toBe('Day04')
  expect(planKey('Day 4-5')).toBeUndefined()
  expect(documentKey('Day45-副本.md')).toBeUndefined()
  const row = bank.find(q => q.id === 'rag-citation-version')!
  expect(planned({ ...row, title: '我自定义的题名' }).extra).toContain('Day45')
  for (const changed of [{ version: 99 }, { unit: '' }, { unit: 'stream' }, { id: 'private', contentId: undefined }]) {
    const info = planned({ ...row, ...changed })
    expect(info.extra).toEqual([])
    expect(info.scope).toBeUndefined()
  }
})

test('个人计划按原文解析，使用个人题号，重复访问不创建草稿或排期', async ({ page }) => {
  const writes: string[] = []
  const row = bank.find(q => q.id === 'rag-citation-version')!
  const q = { ...row, id: 'my-copy', title: '我的核对题', revision: 'v1', answer: '原稿', assistant: {} }
  const files = ['30天加速学习执行表.md', '面试题积累与复习计划.md', 'Day45-详细学习方案.md']
  await page.route('**/practice/**', async route => {
    if (!route.request().isNavigationRequest()) return route.fallback()
    const response = await route.fetch()
    const body = (await response.text()).replace('<head>', '<head><meta name="learn-mode" content="personal">')
    await route.fulfill({ response, body })
  })
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url())
    if (route.request().method() !== 'GET') writes.push(url.pathname)
    if (url.pathname === '/api/capabilities') return route.fulfill({ status: 404 })
    if (url.pathname === '/api/plans') {
      const file = url.searchParams.get('file')
      return route.fulfill({ json: file ? { document: [source, review, '# 只读核对'][files.indexOf(file)] } : { names: files } })
    }
    if (url.pathname === '/api/practice/my-copy') return route.fulfill({ json: { question: q, attempts: [] } })
    return route.fulfill({ json: { aiMode: 'mock', subjects: [{ id: q.subjectId, name: '课程' }], questions: [q] } })
  })
  await page.goto('/practice/?plan=S07')
  await expect(page.locator('.board-row')).toHaveCount(1)
  await expect(page.locator('.board-overview')).toContainText('12/23、12/25、12/29')
  await expect(page.locator('body')).not.toContainText('私人答案')
  await page.getByText('只读查看 Day45 原文').click()
  await expect(page.locator('.board-overview pre')).toContainText('只读核对')
  await expect(page.locator('.scope-check a')).toHaveAttribute('href', /#removal$/)
  await page.getByText('闭卷练习', { exact: true }).click()
  await expect(page.locator('.answer-card h2')).toHaveText('我的核对题')
  await expect(page.locator('.answer-card')).not.toContainText('原稿')
  await page.getByText('返回计划与排期').click()
  await expect(page.locator('.board-row')).toHaveCount(1)
  expect(writes).toEqual([])
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([])
})

test('计划复用同一份记录，保留课节标记、旧排期和变式，自评只推进一次', async ({ page }) => {
  const id = 'agent-host-boundary'
  const key = 'jay.practice.v1.' + id
  const now = Date.now()
  const span = 86400000
  const entry = { question: { ...bank.find(q => q.id === id), revision: 'v1', answer: '保留原稿', assistant: {},
    favorite: true, variant: '换一个宿主呢？', schedule: 'sprint', started: now - span, reviewAt: now - 10,
    note: '我的备注', savedAnswers: [{ answer: '旧稿', createdAt: 1 }] }, attempts: [{ answer: '已有复练', createdAt: 2 }] }
  const records = {
    [key]: JSON.stringify(entry),
    'jay.learn.research-agent.v1': JSON.stringify({ visited: ['hosts'], completed: ['hosts'], review: ['hosts'] }),
    'jay.drill.browser.frontend-ai.today': JSON.stringify({ date: new Date().toDateString(), items: [], done: [] }),
  }
  await page.goto('/')
  await page.evaluate(data => Object.entries(data).forEach(([k, v]) => localStorage.setItem(k, v)), records)
  await page.goto('/practice/?plan=all')
  await expect(page.locator('.board-row')).toHaveCount(39)
  await page.getByRole('button', { name: '专项验证 27' }).click()
  await expect(page.locator('.board-row')).toHaveCount(27)
  await page.getByLabel('选择学习日').selectOption('Day60')
  await expect(page.locator('.board-row')).toContainText('已标记复习')
  await expect(page.locator('.board-row')).toContainText('已读完')
  await expect(page.locator('.board-row')).toHaveCount(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  const link = page.getByText('开始到期复习')
  const path = (await link.getAttribute('href'))!
  await link.click()
  await expect(page.locator('.answer-card h2')).toHaveText(entry.question.variant)
  await expect(page.locator('.answer-card .scope-check')).toHaveCount(0)
  expect(await page.evaluate(() => ({ ...localStorage }))).toMatchObject(records)
  await page.getByLabel('本次闭卷回答').fill('新复练')
  await page.getByText('对照答案', { exact: true }).click()
  await expect(page.locator('.answer-card .scope-check a')).toHaveAttribute('href', /#host-check$/)
  await page.getByText('已经讲清', { exact: true }).click()
  await expect(page.locator('.answer-card')).toContainText('本次复习已记录')
  await page.getByText('返回计划与排期').click()
  await expect(page.getByRole('button', { name: '已到期 0' })).toBeVisible()
  await page.goto(path)
  await expect(page.getByRole('alert')).toContainText('到期状态')
  await expect(page.locator('.answer-card')).toHaveCount(0)
  const latest = await page.evaluate(k => JSON.parse(localStorage.getItem(k)!), key)
  expect(latest.question).toMatchObject({ answer: '保留原稿', reviewAt: now + 2 * span, note: '我的备注',
    savedAnswers: entry.question.savedAnswers, nextVariant: false, favorite: true })
  expect(latest.attempts).toHaveLength(2)
  expect(latest.attempts[1]).toEqual(entry.attempts[0])
  expect(await page.evaluate(() => localStorage.getItem('jay.drill.browser.frontend-ai.today')))
    .toBe(records['jay.drill.browser.frontend-ai.today'])
})

test('两个窗口从计划同时加入复习，旧版本不能覆盖已有选择', async ({ page }) => {
  const id = 'rag-score-boundary'
  const key = 'jay.practice.v1.' + id
  const other = await page.context().newPage()
  for (const tab of [page, other]) {
    await tab.goto('/practice/?plan=Day34')
    await tab.getByText('整理答案与排期').click()
    await expect(tab.getByLabel('复习计划')).toBeVisible()
  }
  await page.getByLabel('复习计划').selectOption('sprint')
  await page.getByRole('button', { name: '加入复习' }).click()
  await expect(page.locator('.answer-card')).toContainText('已加入复习')
  const before = await page.evaluate(k => localStorage.getItem(k), key)
  await other.getByRole('button', { name: '加入复习' }).click()
  await expect(other.locator('.answer-card')).toContainText('另一个窗口已更新')
  expect(await page.evaluate(k => localStorage.getItem(k), key)).toBe(before)
  await other.close()
})

test('提前打开保留未来排期，跨窗口改绑和解绑后只呈现当前关系', async ({ page }) => {
  const row = bank.find(q => q.id === 'agent-host-boundary')!
  const key = 'jay.practice.v1.' + row.id
  const future = Date.now() + 3 * 86400000
  const entry = { question: { ...row, revision: 'v1', answer: '我的答案', assistant: {}, title: '我的宿主题',
    reviewAt: future, weak: true, schedule: 'regular' }, attempts: [{ answer: '旧答', createdAt: 10 }] }
  await page.goto('/')
  const other = await page.context().newPage()
  await other.goto('/')
  const save = (data: unknown) => other.evaluate(([k, v]) => localStorage.setItem(k, v), [key, JSON.stringify(data)])
  await save(entry)
  await page.goto('/practice/?plan=Day62')
  await expect(page.getByRole('button', { name: '已排期 1' })).toBeVisible()
  await expect(page.getByRole('button', { name: '已到期 0' })).toBeVisible()
  await page.getByRole('button', { name: '薄弱题 1' }).click()
  await page.getByText('闭卷练习', { exact: true }).click()
  await expect(page.locator('.answer-card h2')).toHaveText('我的宿主题')
  await page.getByText('返回计划与排期').click()
  await expect(page.locator('.scope-check a')).toHaveAttribute('href', /#host-check$/)
  expect(await page.evaluate(k => localStorage.getItem(k), key)).toBe(JSON.stringify(entry))
  for (const unit of ['stream', '']) {
    const updated = { ...entry, question: { ...entry.question, revision: 'v2' + unit, customUnit: true, unit } }
    await save(updated)
    await expect(page.locator('.board-row a[href^="/courses/"]')).toHaveCount(unit ? 1 : 0)
    await expect(page.locator('.scope-check')).toHaveCount(0)
    expect(await page.evaluate(k => localStorage.getItem(k), key)).toBe(JSON.stringify(updated))
  }
  await other.close()
  await page.goto('/practice/?plan=Day61')
  await expect(page.locator('.board-row')).toHaveCount(0)
  await page.goto('/practice/?id=agent-host-boundary&fromPlan=Day62&via=personal')
  await expect(page.getByRole('alert')).toContainText('来源')
  await expect(page.locator('.answer-card')).toHaveCount(0)
})
