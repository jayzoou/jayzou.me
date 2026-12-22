import { defaults, question, replay } from '../../shared/ai/ragLab'
import type { LibraryUnit } from './course'

const sample = replay(defaults).paragraphs.join('\n')

export const starter = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>图书馆指南</title>
<style>
  body { margin: 18px; background: #10151e; color: white; font: 16px/1.6 system-ui }
  textarea { display: block; width: 100%; box-sizing: border-box; padding: 10px;
    color: inherit; background: #1d2634; font: inherit; border-radius: 8px }
</style>
</head>
<body>
<label>图书馆指南<textarea id="guide" rows="6">${sample}</textarea></label>
<div id="original"></div>
</body>
</html>`

// These snippets run unchanged in the sandbox and in the offline HTML file.
const parse = String.raw`function splitGuide(text) {
  return text.split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean)
    .map((text, i) => ({ n: i + 1, text }))
}`

const search = String.raw`function dayOf(text) {
  const normalized = text.replace(/星期|礼拜/g, '周').replace(/周天/g, '周日')
  return normalized.match(/国庆|春节|五一|节假日|周[一二三四五六日]/)?.[0]
}

function search(question, paragraphs) {
  const day = dayOf(question)
  return paragraphs
    .map(p => {
      const score = day && dayOf(p.text) === day ? 2 : /\d+:\d+/.test(p.text) ? 1 : 0
      return { ...p, score }
    })
    .filter(p => p.score > 0)
    .sort((a, b) => b.score - a.score)
}`

const prompt = `function buildRequest(question, hits, include) {
  const evidence = include
    ? hits.map(({ n, text }) => ({ n, text }))
    : []
  return { question, evidence }
}`

const extract = String.raw`function closeTime(text) {
  const range = text.match(/\d{1,2}:\d{2}\s*[-–—~至]\s*((?:[01]?\d|2[0-3]):[0-5]\d)/)
  return range?.[1]
}

function matching({ question, evidence }) {
  const day = dayOf(question)
  if (!day || !/闭馆|关门|关闭|几点关|开到/.test(question)) return []
  return evidence.filter(p => dayOf(p.text) === day && closeTime(p.text))
}`

const cite = `function showSource(n) {
  const line = document.getElementById('source-' + n)
  if (!line) return
  for (const row of original.children) row.classList.remove('selected')
  line.classList.add('selected')
  line.focus({ preventScroll: true })
  line.scrollIntoView({ block: 'nearest' })
}

function cite(n) {
  const link = document.createElement('button')
  link.textContent = '[' + n + ']'
  link.className = 'cite'
  link.onclick = () => showSource(n)
  let group = answer.querySelector('.references')
  if (!group) {
    group = document.createElement('span')
    group.className = 'references'
    answer.append(group)
  }
  group.append(link)
}`

const verify = `function decide(request) {
  const rows = matching(request)
  if (!rows.length) return { text: '指南缺少这项闭馆信息，无法确认。', rows }
  const times = new Set(rows.map(p => closeTime(p.text)))
  if (times.size > 1) return { text: '闭馆时间有冲突，请先核实原文。', rows }
  const day = dayOf(request.question)
  return { text: day + ' ' + closeTime(rows[0].text) + ' 闭馆。', rows }
}`

const style = `* { box-sizing: border-box }
body { margin: 0 auto; max-width: 800px; background: #10151e; color: #dce6f1;
  padding: 18px 22px; font: 15px/1.65 system-ui; overflow-wrap: anywhere; color-scheme: dark }
header, .row, form { display: flex; align-items: center; flex-wrap: wrap; gap: 8px }
header { justify-content: space-between; margin-bottom: 14px }
header b, .cite, #status { color: #86e0bd }
small, summary, label { font-size: 13px; color: #aebbd0 }
summary, button, label { cursor: pointer }
summary { padding: 6px 0 }
summary:hover { color: white }
textarea, input, button, pre { font: inherit; color: inherit; background: #1d2634; border: 1px solid #354357;
  border-radius: 8px; padding: 7px 11px; min-width: 0; max-width: 100% }
textarea { width: 100%; min-height: 142px; display: block; resize: vertical; margin: 6px 0 10px }
button { font-size: 14px; min-height: 36px }
button:hover { border-color: #8bdab4 }
button.main { background: #87e2bf; color: #142329; border-color: transparent; font-weight: 600 }
:focus-visible { outline: 2px solid #ffc16c; outline-offset: 2px }
form { margin: 10px 0 }
input[type=text] { flex: 1; width: 100% }
#found label { display: inline-flex; align-items: center; min-height: 40px; gap: 6px; color: #cae5da }
input[type=checkbox] { width: 17px; height: 17px; accent-color: #83dfb9 }
#status { font-size: 13px; margin-top: 6px }
#original { margin: 10px 0; max-height: 190px; overflow: auto }
#sources { margin-top: 16px }
#sources #original { height: 148px; margin-bottom: 0 }
#answer { min-height: 36px }
.references { display: inline-block }
#original div, #hits div { padding: 5px 10px; border-left: 2px solid #425169; font-size: 14px }
#original .selected { color: #ffe2a5; background: #47351f; border-color: #ffc16c }
#hits, #reply, #cases { margin-top: 14px }
#hits div:first-of-type { color: #8be1c0; border-color: #8be1c0 }
#reply { padding: 12px 14px; border-radius: 10px; background: #202c3c }
#reply small { display:block }
.cite { margin-left: 6px; padding: 3px 10px; font-weight: 650 }
pre { font: 13px/1.6 monospace; margin: 0; white-space: pre-wrap; overflow: auto; max-height: 168px }
#cases button { font-size: 13px; padding: 5px 9px }
#cases button[aria-pressed=true] { border-color: #ffc16c; color:#ffc16c }
#caseNote { color: #ffce83; font-size: 13px; margin-top: 6px }
#cases + details { margin-top: 10px }
@media(max-width:480px) {
  body { padding: 14px 12px; font-size:14px }
  button { min-height:40px }
  #answer { min-height: 42px }
  #cases { display: grid; grid-template-columns: repeat(2,1fr) }
}
`

const imports = `const byId = id => document.getElementById(id)
const editor = byId('guide')
const original = byId('original')
const report = byId('status')
const sample = editor.value
let paragraphs = []
let saved = sample

function printRows(target, rows) {
  target.replaceChildren()
  for (const p of rows) {
    const row = document.createElement('div')
    row.textContent = '[' + p.n + '] ' + p.text
    if (target === original) {
      row.id = 'source-' + p.n
      row.tabIndex = -1
    }
    target.append(row)
  }
}

function loadGuide(text) {
  editor.value = text
  paragraphs = splitGuide(text)
  printRows(original, paragraphs)
  report.textContent = paragraphs.length ? '已导入 ' + paragraphs.length + ' 段原文' : '请先填入指南'
}

function restoreGuide(text) {
  saved = text
  loadGuide(saved)
  refresh()
}

byId('import').onclick = () => {
  restoreGuide(editor.value)
  document.dispatchEvent(new Event('guide-imported'))
}
byId('sample').onclick = () => {
  editor.value = sample
  editor.dispatchEvent(new Event('input'))
}
editor.oninput = () => {
  paragraphs = []
  original.replaceChildren()
  report.textContent = '内容已变动，请重新导入'
  clearResults()
}`

const scenarios = `function switchCase(mode) {
  let text = sample
  if (mode === 'conflict') text += '\\n周日 9:00–18:00'
  if (mode === 'mine') text = saved
  loadGuide(text)
  input.value = mode === 'missing' ? '图书馆国庆几点闭馆？' : input.defaultValue
  byId('include').checked = true
  byId('document').open = false
  for (const button of byId('cases').children) {
    button.setAttribute('aria-pressed', String(button.dataset.mode === mode))
  }
  run()
}
for (const button of byId('cases').children) {
  button.onclick = () => switchCase(button.dataset.mode)
}`

type Version = LibraryUnit['version']

function script(v: Version, broken: boolean) {
  const canAsk = v >= 2
  const canReply = v >= 3
  const checks = v === 5 && !broken
  const searchCode = v === 2 && broken
    ? search.slice(0, search.indexOf('function search')) + 'function search(question, paragraphs) { return paragraphs.slice(0, 1) }'
    : search
  const run = `function run() {
  clearResults()
  const question = input.value.trim()
  if (!question || !paragraphs.length) return
  const hits = search(question, paragraphs)
  byId('found').hidden = false
  byId('found').style.visibility = 'visible'
  byId('count').textContent = '候选段落 · ' + hits.length
  printRows(byId('hits'), hits)${canReply ? `
  const request = buildRequest(question, hits, byId('include').checked)
  byId('data').textContent = JSON.stringify(request, null, 2)
  byId('reply').hidden = false${checks ? `
  const result = decide(request)
  answer.textContent = result.text
  result.rows.forEach(p => cite(p.n))` : `
  const row = matching(request)[0]
  if (!row) {
    answer.textContent = '本次请求里没有能确定闭馆时间的原文。'
    return
  }${broken && v === 4 ? `
  // 故意把另一段的时间写进回答，引用编号保持不变。
  const other = request.evidence.find(p => p.n !== row.n && closeTime(p.text))
  const time = closeTime((other || row).text)` : `
  const time = closeTime(row.text)`}
  answer.textContent = dayOf(question) + ' ' + time + ' 闭馆。'${v >= 4 ? '\n  cite(row.n)' : ''}`}` : ''}
}`
  const wiring = canAsk ? `const input = byId('question')
${canReply ? "const answer = byId('answer')" : ''}
function clearResults() {
  byId('found').hidden = true
  byId('hits').replaceChildren()
  for (const p of original.children) p.classList.remove('selected')
  ${canReply ? `byId('reply').hidden = true
  answer.replaceChildren()
  byId('data').textContent = ''` : ''}
}
${run}
input.oninput = () => {
  // 输入时保留结果区的高度，避免手机键盘弹出时按钮跳动。
  byId('found').style.visibility = 'hidden'
}
byId('ask').onsubmit = event => {
  event.preventDefault()
  run()
}
${canReply ? "byId('include').onchange = run" : ''}
${v === 5 ? scenarios : ''}
function refresh() {
  ${v === 5 ? `for (const b of byId('cases').children) b.setAttribute('aria-pressed', String(b.dataset.mode === 'mine'))` : ''}
  run()
}
restoreGuide(sample)
${v === 5 && broken ? "switchCase('conflict')" : ''}` : `function clearResults() {}
function refresh() {}`
  const parts = [parse, imports, canAsk && searchCode, canReply && prompt, canReply && extract,
    v >= 4 && cite, checks && verify, wiring]
  const focus = [parse, searchCode, prompt, cite, verify][v - 1]
  return { js: parts.filter(Boolean).join('\n\n'), focus }
}

export function guideProject(v: Version, broken = false) {
  const { js, focus } = script(v, broken)
  const original = '<div id="original" aria-label="原文段落"></div>'
  const include = broken && v === 3 ? 'disabled' : 'checked'
  const source = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>阿橘 · 图书馆助手 V${v}</title>
<style>${style}</style>
</head>
<body>
<header><b>阿橘 · 图书馆助手</b><small>本地模拟 · V${v}</small></header>
${v === 5 ? `<div id="cases" class="row" role="group" aria-label="验收场景">
  <button data-mode="mine">我的指南</button>
  <button data-mode="normal">原文一致</button>
  <button data-mode="missing">资料缺失</button>
  <button data-mode="conflict">资料冲突</button>
</div>
<div id="caseNote">验收样例临时替换原文，切回「我的指南」即可恢复。</div>` : ''}
<details id="document"${v === 1 ? ' open' : ''}>
  <summary>查看或修改指南 · 每行一段</summary>
  <textarea id="guide" aria-label="图书馆指南" maxlength="4000">${sample}</textarea>
  <div class="row"><button id="import" class="main">导入指南</button><button id="sample">填入示例</button></div>
  ${v < 4 ? original : ''}
</details>
<div role="status" id="status">还没有导入资料</div>
${v >= 2 ? `<form id="ask">
  <input id="question" type="text" aria-label="问题" required maxlength="120" value="${question}">
  <button class="main">${v === 2 ? '查找段落' : '提问'}</button>
</form>
<small>试问周六、周日或国庆几点闭馆。时间格式如 9:00–17:00。</small>
<div id="found" hidden>
  <details ${v <= 3 ? 'open' : ''}>
    <summary id="count">候选段落</summary>
    <div id="hits"></div>
  </details>
  ${v >= 3 ? `<label><input id="include" type="checkbox" ${include}> 把原文放进请求</label>
  <details ${v === 3 ? 'open' : ''}><summary>本次请求</summary><pre id="data"></pre></details>
  <div id="reply" aria-live="polite" hidden>
    <small>阿橘的回答${v >= 4 ? ' · 点编号核对原文' : ''}</small>
    <div id="answer"></div>
  </div>` : ''}
</div>` : ''}
${v >= 4 ? `<section id="sources"><small>图书馆指南 · 原文对照</small>${original}</section>` : ''}
<script>
${js}
</script>
</body>
</html>`
  return { source, focus }
}
