import { project } from './project'

// 可下载的示例采用单个 data 行组成事件的 Chat Completions 兼容接口。
export const client = String.raw`async function* model(messages, signal) {
  const response = await fetch('/api/chat', {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages })
  })
  if (!response.ok || !response.body) throw Error('请求失败')
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) return
      buffer += value
      const blocks = buffer.split(/\r?\n\r?\n/)
      buffer = blocks.pop()
      for (const block of blocks) {
        const row = block.split(/\r?\n/).find(line => line.startsWith('data:'))
        if (!row) continue
        const data = row.slice(5).trim()
        if (data === '[DONE]') {
          yield data
          return
        }
        const event = JSON.parse(data)
        if (event.error) throw Error('模型返回错误')
        const part = event.choices?.[0]?.delta?.content
        if (typeof part === 'string' && part) yield part
      }
    }
  } finally {
    await reader.cancel()
  }
}`

export const server = `// Node.js 22 · 仅供本机练习。模型使用真实接口，数据库与并发故障仍为模拟。
import { createServer } from 'node:http'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'

const { MODEL_URL, MODEL_NAME, MODEL_API_KEY } = process.env
if (!MODEL_URL || !MODEL_NAME || !MODEL_API_KEY) {
  throw Error('请配置 MODEL_URL、MODEL_NAME 和 MODEL_API_KEY')
}

const app = createServer(async (req, res) => {
  const host = '127.0.0.1:' + app.address().port
  if (req.headers.host !== host) return res.writeHead(403).end()
  if (req.method === 'GET' && req.url === '/') {
    return res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'X-Frame-Options': 'DENY',
    }).end(page)
  }
  if (req.method !== 'POST' || req.url !== '/api/chat') return res.writeHead(404).end()
  if (req.headers.origin !== 'http://' + host) return res.writeHead(403).end()
  const abort = new AbortController()
  res.on('close', () => abort.abort())
  try {
    let body = ''
    req.setEncoding('utf8')
    for await (const chunk of req) {
      body += chunk
      if (body.length > 64000) return res.writeHead(413).end()
    }
    const { messages } = JSON.parse(body)
    if (!Array.isArray(messages) || !messages.every(m =>
      ['user', 'assistant'].includes(m.role) && typeof m.content === 'string'
    )) return res.writeHead(400).end()
    const upstream = await fetch(MODEL_URL, {
      method: 'POST', redirect: 'error',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + MODEL_API_KEY },
      body: JSON.stringify({
        model: MODEL_NAME, stream: true,
        messages: [{ role: 'system', content: '你是面试教练阿橘，每次只问一道题。' }, ...messages]
      }),
      signal: AbortSignal.any([abort.signal, AbortSignal.timeout(60000)])
    })
    if (!upstream.ok || !upstream.body) return res.writeHead(502).end()
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' })
    await pipeline(Readable.fromWeb(upstream.body), res)
  } catch {
    if (!res.headersSent) res.writeHead(502).end()
    else res.destroy()
  }
})

app.listen(0, '127.0.0.1', () => console.log('http://127.0.0.1:' + app.address().port + '/'))`

export function modelExample() {
  const { source } = project('conflict', true, client)
  return server + '\n\nconst page = ' + JSON.stringify(source) + '\n'
}
