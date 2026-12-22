import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { createInterface } from 'node:readline'

test('选修示例可独立运行，完整解析分块事件，断开时不提交', async ({ page }, testInfo) => {
  await page.goto('/courses/reliable-chat/challenge/')
  await page.getByText('选做 · 在自己电脑上接一个模型').click()
  const waiting = page.waitForEvent('download')
  await page.getByRole('button', { name: '下载带模型接口的示例' }).click()
  const file = testInfo.outputPath('coach.mjs')
  await (await waiting).saveAs(file)
  const requests: string[] = []
  const upstream = createServer(async (req, res) => {
    let body = ''
    for await (const chunk of req) body += chunk
    requests.push(body)
    if (req.headers.authorization !== 'Bearer local-test') return res.writeHead(401).end()
    res.writeHead(200, { 'Content-Type': 'text/event-stream' })
    const bytes = Buffer.from('data: {"choices":[{"delta":{"content":"青梧"}}]}\r\n\r\n')
    const at = bytes.indexOf('青') + 1
    res.write(bytes.subarray(0, at))
    setTimeout(() => {
      res.write(bytes.subarray(at))
      res.end(requests.length === 1 ? '' : 'data: [DONE]\n\n')
    }, 20)
  })
  upstream.listen(0, '127.0.0.1')
  await once(upstream, 'listening')
  const address = upstream.address()
  if (!address || typeof address === 'string') throw Error('No local port')
  const child = spawn(process.execPath, [file], {
    env: { MODEL_URL: 'http://127.0.0.1:' + address.port, MODEL_NAME: 'demo', MODEL_API_KEY: 'local-test' },
    signal: AbortSignal.timeout(25000),
  })
  try {
    const lines = createInterface({ input: child.stdout })
    const [url] = await once(lines, 'line')
    const response = await page.goto(url)
    expect(await response?.text()).not.toContain('local-test')
    await page.getByLabel('消息').fill('中断的一轮')
    await page.getByRole('button', { name: '发送', exact: true }).click()
    await expect(page.getByRole('status')).toContainText('回复中断')
    await page.getByLabel('消息').fill('继续练习')
    await page.getByRole('button', { name: '发送', exact: true }).click()
    await expect(page.getByRole('status')).toContainText('已保存')
    await expect(page.locator('.assistant').last()).toHaveText('青梧')
    expect(requests[1]).toContain('继续练习')
    expect(requests[1]).not.toContain('中断的一轮')
  } finally {
    child.kill()
    upstream.closeAllConnections()
    upstream.close()
  }
})
