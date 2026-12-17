import type { StreamExperiment } from './streamState.js'

const encoder = new TextEncoder()
export const greeting = '记住，我的代号是青梧'
export const followUp = '我的代号是什么？'
const frame = (content: string) => 'data: ' + JSON.stringify({ choices: [{ delta: { content } }] }) + '\r\n\r\n'
const hello = frame('你好')
const body = hello + frame('青') + frame('梧')
const bytes = encoder.encode(body + 'data: [DONE]\r\n\r\n')
const firstByte = encoder.encode(hello.slice(0, hello.indexOf('你'))).length
const firstEvent = encoder.encode(hello).length
const finalText = encoder.encode(body).length

export type Moment = {
  title: string; cursor: string; note: string; text: string; decoded: string; hex: string
  buffer: string; events: string[]; done: boolean; failed: boolean
}

function boundaries(split: StreamExperiment['split']) {
  switch (split) {
    case 'byte': return Array.from(bytes, (_, i) => i + 1)
    case 'json': return [12, firstByte, firstEvent, finalText, bytes.length]
    case 'all': return [bytes.length]
    case 'demo': return [firstByte + 1, firstEvent - 3, firstEvent, firstEvent + encoder.encode(frame('青')).length, finalText, bytes.length]
  }
}

// Reconstruct the finite sample from scratch for seeking and server-side tutoring.
// The lesson sends only data fields. Day 11's full parser also supports event names and comments.
export function replayStream(e: StreamExperiment) {
  const empty = { text: '', decoded: '', hex: '', buffer: '', events: [], done: false, failed: false }
  const moments: Moment[] = [
    { ...empty, title: '发送', cursor: 'send', note: '浏览器发出一个问题，messages 里只有一条 user 消息。' },
    { ...empty, title: '代理', cursor: 'proxy', note: 'Node 校验请求，用服务端密钥向 DeepSeek 请求流式回答。' },
    { ...empty, title: '生成', cursor: 'generate', note: '模型开始返回事件。样本只回放正文和结束标记。' },
    { ...empty, title: '转发', cursor: 'relay', note: 'Node 开始逐块转发响应体。每次读取的大小由传输过程决定。' },
  ]
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let start = 0
  let text = ''
  let buffer = ''
  for (const end of boundaries(e.split)) {
    const part = bytes.subarray(start, end)
    start = end
    const hex = Array.from(part, n => n.toString(16).toUpperCase().padStart(2, '0')).join(' ')
    let decoded: string
    try {
      decoded = decoder.decode(part, { stream: e.incremental })
      if (end === bytes.length) decoded += decoder.decode()
    } catch {
      moments.push({ ...empty, text, buffer, hex, failed: true, title: '解码失败', cursor: 'decode',
        note: 'fatal 模式下，单独解码残缺的 UTF-8 字符会抛错。开启流式解码再试。' })
      break
    }
    buffer += decoded
    const blocks = buffer.split(/\r\n\r\n|\n\n|\r\r/)
    buffer = blocks.pop() ?? ''
    const events = blocks.map(block => block.split(/\r\n|[\n\r]/).filter(line => line.startsWith('data:'))
      .map(line => line.slice(5).replace(/^ /, '')).join('\n'))
    let done = false
    let added = ''
    for (const data of events) {
      if (data === '[DONE]') { done = true; break }
      const payload: { choices: { delta: { content: string } }[] } = JSON.parse(data)
      added += payload.choices[0]?.delta.content ?? ''
    }
    if (added && !done) moments.push({ ...empty, text, hex, events, buffer, decoded,
      title: '取增量', cursor: 'delta', note: '已解析出「' + added + '」，等待下一帧绘制。' })
    text += added
    const partial = end === firstByte + 1
    const waiting = end === firstEvent - 3
    const title = done ? '[DONE]' : added ? '+' + added : partial ? '半个字' : waiting ? '等空行' : '缓冲'
    const cursor = done ? 'finish' : added ? 'paint' : partial || !decoded ? 'decode' : 'frame'
    const note = done ? '收到 [DONE] 且有正文，这轮问答可以存入历史。'
      : partial ? '「你」只到了 E4，解码器还在等 BD A0。'
      : waiting ? '已解出「你好」，还缺事件末尾的空行。气泡暂时不动。'
      : end === finalText ? '四个字都出现了，还没收到 [DONE]。在此停止，看看下次请求会带几条消息。'
      : added ? '完整事件到达，气泡追加「' + added + '」。' : '字节还在到达，暂时没有完整事件。'
    moments.push({ title, cursor, note, text, decoded, hex, buffer, events, done, failed: false })
  }
  return moments
}

export function playback(e: StreamExperiment) {
  const moments = replayStream(e)
  const tick = Math.min(e.tick, moments.length - 1)
  const moment = moments[tick]!
  const stopped = e.end !== 'pending'
  const committed = !stopped && moment.done && !!moment.text
  const messages = committed ? [greeting, moment.text, followUp] : [followUp]
  const status = e.end === 'stop' ? '主动停止' : e.end === 'broken' ? '意外断流' : moment.failed ? '解码失败'
    : committed ? '已写入历史' : '尚未写入'
  return { moments, tick, moment, messages, committed, status, stopped }
}

export function conversation(e: StreamExperiment) {
  const history = [
    [greeting, '你好青梧'],
    [followUp, e.rollback ? '青梧' : '你的代号是青梧。'],
  ] as const
  const user = e.turn === 1 ? greeting : e.turn === 4 ? '请用代号写一句开场白' : followUp
  const pairs = e.session === 'B' ? [] : history.slice(0, e.turn === 1 ? 0 : e.turn === 4 ? 2 : 1)
  const messages = [{ role: 'user', content: user }]
  const size = (rows: typeof messages) => encoder.encode(JSON.stringify({ messages: rows, temperature: 1 })).length
  const sizes = pairs.map(([q,a]) => size([{ role: 'user', content: q }, { role: 'assistant', content: a }, ...messages]) - size(messages))
  let kept = 0
  for (const [q, a] of pairs.slice().reverse()) {
    const next = [{ role: 'user', content: q }, { role: 'assistant', content: a }, ...messages]
    if (kept >= e.limit || size(next) > e.budget) break
    messages.splice(0, 0, ...next.slice(0, 2))
    kept++
  }
  return { messages, sizes, bytes: size(messages), omitted: pairs.length - kept }
}

// A synthetic clock, separate from the article's two measured runs.
export function timing(e: StreamExperiment) {
  const done = 740 + e.latency
  const first = (e.buffered ? 740 : 220) + e.latency
  const paint = Math.min(done, Math.ceil(first / e.paint) * e.paint)
  return { headers: 90 + e.latency, first, paint, done }
}

export function describeLab(path: string, e: StreamExperiment) {
  if (path === 'memory') return JSON.stringify({ scenario: '独立的两轮样本，第一轮成功，第二轮重新生成。B 是空白会话。', ...conversation(e) })
  if (path === 'speed') return JSON.stringify({ simulationMs: timing(e), measured: '独立短问答首段 430ms，DONE 497ms，19 token。' })
  const { tick, moment, status, messages, stopped, committed } = playback(e)
  const saved = committed ? '已保存 1 轮问答。' : '已保存 0 轮问答。'
  const when = !stopped && !moment.done && !moment.failed ? '若现在停止再追问' : '下一次追问'
  const sample = { 本步事件: moment.events, 未派发: moment.buffer, 解码: moment.decoded, 块尾字节: moment.hex.slice(-80) }
  return '回放第 ' + (tick + 1) + ' 步，' + status + '。气泡' + (moment.text ? '显示「' + moment.text + '」' : '还没有正文')
    + '，' + (moment.done ? '已收到' : '未收到') + '[DONE]。' + saved + when + '会发 ' + messages.length
    + ' 条消息，最后一条是待发问题。' + JSON.stringify(messages) + '。' + JSON.stringify(sample)
}
