import { expect, test } from '@playwright/test'

test('按来源备份旧键，回读不写入存储，也不访问工作台', async ({ page }) => {
  const api: string[] = []
  page.on('request', r => { if (r.url().includes('/api/')) api.push(r.url()) })
  await page.addInitScript(() => {
    localStorage.setItem('jay.practice.v1.retired', '{"attempts":[{"answer":"旧答案"}]}')
    localStorage.setItem('jay.studio.v1.own', '损坏的记录')
    localStorage.setItem('jay.plan.v2.test', '{"source":"  原文"}')
    localStorage.setItem('jay.practice.secret', '不属于学习数据')
    sessionStorage.setItem('jay.draft.personal.test.review.旧题', '"未提交"')
  })
  await page.goto('/backup/')
  await expect(page.getByText('1 条格式异常，导出保留原值。')).toBeVisible()
  const read = () => page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))
  const before = await read()
  async function download(n: number) {
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '导出 ' + n + ' 条记录' }).click()])
    const chunks: Buffer[] = []
    for await (const chunk of await file.createReadStream()) chunks.push(chunk)
    return Buffer.concat(chunks).toString()
  }
  const first = await download(3)
  expect(first).not.toContain('未提交')
  expect(first).not.toContain('不属于学习数据')
  expect(first).toContain('损坏的记录')
  expect(first).toContain('  原文')
  expect(first).toContain('旧答案')
  await page.getByRole('checkbox').check()
  const all = await download(4)
  expect(all).toContain('未提交')
  const verify = (data: string) => page.getByLabel('选择备份文件').setInputFiles({
    name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(data),
  })
  await verify(all)
  await expect(page.getByRole('status')).toContainText('回读校验通过')
  await verify(all.replace('旧答案', '篡改'))
  await expect(page.getByRole('status')).toContainText('无法校验')
  expect(await read()).toBe(before)
  expect(api).toEqual([])
})

test('存储被拒时不把读取失败当成没有数据', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw Error('denied') } }))
  await page.goto('/backup/')
  await expect(page.getByRole('alert')).toContainText('导出可能不完整')
  await expect(page.getByText('此来源未发现已知的学习记录。')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /导出/ })).toBeDisabled()
})
