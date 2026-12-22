import { steps } from './steps'
import type { BuildId } from './course'
import sheet from './chat.css?raw'

const versions: Record<BuildId, number> = { start: 1, chunks: 2, stream: 3, 'lost-ack': 4, conflict: 5 }

const markup = `<section id="list" aria-label="聊天记录" aria-live="polite"></section>
<form id="composer">
  <input id="draft" aria-label="消息" maxlength="200" autocomplete="off" placeholder="输入你的问题…" required>
  <button id="send">发送</button>
</form>`

const sendFirst = `composer.onsubmit = async event => {
  event.preventDefault()
  const question = draft.value.trim()
  if (!question || send.disabled) return
  draft.value = ''
  send.disabled = true
  bubble('user', question)
  const answer = bubble('assistant', '正在思考…')
  try {
    const messages = [{ role: 'user', content: question }]
    const text = await reply(messages)
    answer.textContent = text
    remember(question, text)
  } finally {
    send.disabled = false
    draft.focus()
  }
}`

const mock = String.raw`// 本地练习用的模型替身，只读取传入的消息。
function reply(messages) {
  const question = messages.at(-1).content
  const code = /代号是([^？?，。！\s]{1,12})/
  if (/代号是什么/.test(question)) {
    const last = messages.slice(0, -1).reverse()
      .find(m => m.role === 'user' && !m.content.includes('代号是什么') && code.test(m.content))
    return last ? '你的代号是' + last.content.match(code)[1] + '。' : '我还不知道你的代号。'
  }
  if (code.test(question)) return '你好' + question.match(code)[1]
  if (question.includes('事件循环')) return '先执行同步代码。你知道 Promise 和定时器谁先执行吗？'
  if (question.includes('浏览器')) return '浏览器拿到 HTML 之后，如何把它变成屏幕上的像素？'
  if (question.includes('出一道')) return '第一题，怎样避免用户连续点击发送，提交两次相同的消息？'
  if (question.includes('前端')) return '你好！我是阿橘。说说你最近做的一个前端项目吧。'
  return '你提到了「' + question.slice(0, 24) + '」。可以举一个实际项目里的例子吗？'
}`

const stream = `// 模拟已经解析好的流式事件。正文和结束信号分开发送。
async function* model(messages, signal) {
  const text = reply(messages)
  const chars = Array.from(text)
  const size = Math.ceil(chars.length / 7)
  for (let i = 0; i < chars.length; i += size) {
    await wait(170)
    if (signal.aborted) return // 停止时不发送结束标记
    yield chars.slice(i, i + size).join('')
  }
  yield '[DONE]'
}`

const context = `const messages = turns.flatMap(({ question, text }) => [
      { role: 'user', content: question },
      { role: 'assistant', content: text }
    ])
    messages.push({ role: 'user', content: question })`

const append = `text += part
      answer.textContent = text`
const guard = `if (!done || !text) {
      status('回复中断 · 这轮没有进入历史')
      return
    }`
const check = `if (expected !== database.revision) return 'stale_chat'`

const pending = `if (!receipt) {
    pending = turn
    status(turn.id + ' · 待确认，先不要重发')
    verify.hidden = false
    return
  }`

const verifyResult = `verify.onclick = () => {
  const result = database.results.get(pending.id)
  if (!result) return status('还没有终态，稍后再查')
  if (result === 'rolled_back') {
    draft.value = pending.question
    status(pending.id + ' · 已回滚，草稿已恢复，可以重试')
  } else {
    revision = result.revision
    remember(pending.question, pending.text)
    status(result.id + ' · 已确认保存 v' + revision + '，无需重发')
  }
  pending = null
  verify.hidden = true
  lock(false)
}`
const conflict = `if (receipt === 'stale_chat') {
    draft.value = question
    pending = turn
    reload.textContent = '加载最新对话'
    status('版本冲突 · 另一窗口已保存，草稿已保留')
    return
  }`
const receiveText = (overwrite: boolean) => `let text = ''
    let done = false
    for await (const part of model(messages, controller.signal)) {
      if (controller.signal.aborted) break
      if (part === '[DONE]') {
        done = mode !== 'broken'
        break
      }
      ${overwrite ? 'text = part\n      answer.textContent = text' : append}
      list.scrollTop = list.scrollHeight
    }`

const storage = (v: number, fixed: boolean) => `// 内存里的服务端替身。真实应用应在数据库事务中完成这一段。
const database = { revision: 4, turns: [], results: new Map() }
let revision = database.revision
let serial = 0
let pending = null
const verify = document.querySelector('#verify')
const reload = document.querySelector('#reload')

function commit(turn, expected, draftHistory, mode) {
  if (database.results.has(turn.id)) return database.results.get(turn.id)
  ${v === 5 && fixed ? check : '// 尚未保护并发写入'}
  if (mode === 'cancel') {
    database.results.set(turn.id, 'rolled_back')
    return null
  }
  database.turns = [...draftHistory, turn]
  database.revision++
  const result = { id: turn.id, revision: database.revision }
  database.results.set(turn.id, result)
  return mode === 'lost' ? null : result
}

function save(question, text, mode) {
  const turn = { id: 'R' + (++serial), question, text }
  ${v === 5 ? `if (mode === 'race') {
    const other = { id: 'B' + serial, question: '另一窗口 · 先练习 CSS', text: '如何让元素水平居中？' }
    commit(other, database.revision, database.turns, 'normal')
  }` : ''}
  const receipt = commit(turn, revision, turns, mode)
  ${v === 5 && fixed ? conflict : ''}
  ${v === 5 || fixed ? pending : `if (!receipt) {
    status('保存失败 · 请重发')
    return
  }`}
  revision = receipt.revision
  remember(question, text)
  status(turn.id + ' · 已保存 v' + revision + (mode === 'race' ? ' · 覆盖了另一窗口的修改' : ''))
}

${verifyResult}

reload.onclick = () => {
  revision = database.revision
  restore(database.turns)
  pending = null
  reload.textContent = '重读历史'
  status('已加载 v' + revision + (draft.value ? ' · 核对草稿后再发送' : ''))
  lock(false)
}`

function streaming(v: number, fixed: boolean, exercise: boolean) {
  const validEnd = v !== 3 || fixed
  return `const stopButton = document.querySelector('#stop')
const scenario = document.querySelector('#scenario')
let controller
stopButton.onclick = () => controller.abort()

function lock(busy) {
  const blocked = ${v >= 4 ? '!!pending' : 'false'}
  send.disabled = busy || blocked
  draft.disabled = busy || blocked
  stopButton.hidden = !busy
  send.hidden = busy
  ${v >= 3 ? `scenario.disabled = busy || blocked
  document.querySelector('#follow').disabled = busy || blocked` : ''}
  ${v >= 4 ? 'reload.disabled = busy || !verify.hidden' : ''}
}

composer.onsubmit = async event => {
  event.preventDefault()
  const question = draft.value.trim()
  if (!question || send.disabled) return
  const mode = scenario?.value ?? 'normal'
  if (scenario) scenario.value = 'normal'
  draft.value = ''
  controller = new AbortController()
  lock(true)
  bubble('user', question)
  const answer = bubble('assistant', '正在思考…')
  status('生成中…')
  try {
    ${v >= 3 ? context : "const messages = [{ role: 'user', content: question }]"}
    ${v >= 3 ? "document.querySelector('#request').textContent = JSON.stringify(messages, null, 2)" : ''}
    ${receiveText(v === 2 && !fixed)}
    if (!text) answer.textContent = '没有收到正文'
    ${validEnd ? guard : exercise ? '// text 是收到的正文，done 表示是否收到了结束标记。' : '// 如果忘记判断结束标记，断开的问答也会进入历史。'}
    ${v >= 4 ? 'save(question, text, mode)' : `remember(question, text)
    status(${v === 2 ? "'接收完毕'" : exercise ? "done ? '接收完毕' : '连接中断'" : "done ? '已记住完整问答' : '断流 · 仍写入了历史'"})`}
  } catch (error) {
    answer.textContent = answer.textContent === '正在思考…' ? '未完成' : answer.textContent
    status(controller.signal.aborted ? '已停止 · 没有写入历史' : '请求中断 · 请稍后再试')
  } finally {
    lock(false)
  }
}
${v >= 3 ? `document.querySelector('#follow').onclick = () => {
  draft.value = '我的代号是什么？'
  composer.requestSubmit()
}` : ''}`
}

const helpers = `const list = document.querySelector('#list')
const composer = document.querySelector('#composer')
const draft = document.querySelector('#draft')
const send = document.querySelector('#send')
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
let turns = []

function status(text) {
  document.querySelector('#status').textContent = text
}

function bubble(role, text) {
  const row = document.createElement('div')
  row.className = role
  row.textContent = text
  list.append(row)
  list.scrollTop = list.scrollHeight
  return row
}

function remember(question, text) {
  turns.push({ question, text })
  document.dispatchEvent(new Event('turns-changed'))
  status('已收到回复')
}

function restore(rows) {
  turns = rows.slice()
  document.dispatchEvent(new Event('turns-changed'))
  list.replaceChildren()
  for (const row of turns) {
    bubble('user', row.question)
    bubble('assistant', row.text)
  }
}`

export function project(id: BuildId, fixed: boolean, onlineModel?: string, startNormally = false) {
  const v = versions[id]
  const data = steps[id]
  const mode = (onlineModel || startNormally) ? 'normal' : v === 4 ? 'lost' : v === 5 ? 'race' : v === 3 && !fixed ? 'broken' : 'normal'
  const modes = [['normal', '正常对话'], ['broken', '结束前断流'], ['lost', '回执丢失'], ['cancel', '提交前停止'], ['race', '另一窗口先写']]
  const tools = v >= 3 ? `<div class="tools">
  <label>下次发送 <select id="scenario" aria-label="模拟场景">
    ${modes.slice(0, v === 3 ? 2 : v === 4 ? 4 : 5).map(([key, label]) =>
      `<option value="${key}"${key === mode ? ' selected' : ''}>${label}</option>`).join('\n    ')}
  </select></label>
  <button id="follow">追问代号</button>
  ${v >= 4 ? '<button id="reload">重读历史</button><button id="verify" hidden>核对本次提交</button>' : ''}
</div>` : ''
  const form = v === 1 ? markup : markup.replace('</form>', '  <button type="button" id="stop" hidden>停止</button>\n</form>')
  const reply = v === 1 ? mock.replace('function reply(messages) {', 'async function reply(messages) {\n  await wait(450)') : onlineModel || mock + '\n\n' + stream
  const save = v >= 4 ? storage(v, fixed) : ''
  const run = v === 1 ? fixed ? sendFirst : `composer.onsubmit = event => {
  event.preventDefault()
  status('还没有接上发送逻辑，试试本节成品')
}` : streaming(v, fixed, startNormally && v === 3 && !fixed)
  const code = [helpers, reply, save, run, `draft.value = '${data.prompt}'`].filter(Boolean).join('\n\n')
  const source = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>阿橘 · 面试教练 V${v}</title>
<style>
${sheet}
</style>
</head>
<body>
<main>
<header>阿橘 · 面试教练 <small>${onlineModel ? '模型服务' : '本地模拟'} · V${v}</small></header>
${form}
<div id="status" role="status">${v > 3 ? '模拟数据库 · 起始版本 v4' : '可以修改问题，再按回车发送'}</div>
${tools}
${v >= 3 ? '<details><summary>本次请求</summary><pre id="request">等待发送</pre></details>' : ''}
</main>
<script>
${code}
</script>
</body>
</html>`
  const focus = {
    start: markup + '\n\n' + sendFirst,
    chunks: stream + '\n\n' + receiveText(false),
    stream: context + '\n\n    ' + guard + '\n    remember(question, text)',
    'lost-ack': pending + '\n\n' + verifyResult,
    conflict: '// 服务端 commit 内\n' + check + '\n\n// 客户端收到冲突后\n' + conflict,
  }[id]
  return { source, v, focus }
}
