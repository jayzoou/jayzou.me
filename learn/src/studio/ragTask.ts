import type { ExerciseTask } from './foundationTasks'
import * as extra from './rankTask'
import { record, labels, type Trace, type Verdict } from '../rag'

const clean: Trace = { ...record, finish: 'stop', text: true, cited: ['A', 'B'], supported: true }
type Test = { name: string; trace: Trace; expected: Verdict; reason: string }
function change(name: string, patch: Partial<Trace>, expected: Verdict, reason: string): Test {
  return { name, trace: { ...clean, ...patch }, expected, reason }
}
export const tests: Test[] = [
  {
    name: '实测 Q08',
    trace: record,
    expected: 'length',
    reason: '规则与例外已找齐，按同版路由还原两段都进入请求。结束事件记录了长度限制。',
  },
  change('完整对照', {}, 'ok', '每组必要证据都能从引用指回原文，且逐句复核通过。'),
  change(
    '第一份记录',
    { hits: ['A', 'C'], sent: ['A', 'C'], cited: ['A'], supported: false },
    'retrieval',
    '必要的 B 在候选阶段就缺失。后面再重排也找不回来。',
  ),
  change(
    '第二份记录',
    { sent: ['A', 'C'], cited: ['A'], supported: false },
    'context',
    '候选里有 B，请求里却没有。先查段落筛选。',
  ),
  change('第三份记录', { cited: ['A', 'C'] }, 'citation', '即使结论碰巧正确，C 也不能代替支持例外的 B。'),
  change('第四份记录', { supported: false }, 'unsupported', '编号都对，原文却不支持结论。要逐条复核断言。'),
  change(
    '第五份记录',
    { sent: null, finish: null, text: false, cited: null, supported: null },
    'unknown',
    '缺请求和结束事件。没有正文不能单独证明截断。',
  ),
  change('第六份记录', { finish: 'length' }, 'length', '仅改变结束原因。已经收到正文也可能没有写完。'),
  change(
    '第七份记录',
    { required: ['R', 'K'], hits: ['K', 'R'], sent: ['K'], cited: ['K'] },
    'context',
    '改了段落标识与顺序，仍要逐组比较。',
  ),
  change('第八份记录', { supported: null }, 'unknown', '编号齐全不能代替人工核对。'),
]
export const starter = `function diagnose(trace) {
  const { required, hits, sent, finish, text, cited, supported } = trace
  // 先找出哪一步第一次缺少必要段落，再检查生成和引用。
  // 每一步只使用当前记录，不要依赖题号或固定段落名。
  return 'unknown'
}`
export const solution = `function diagnose(trace) {
  const { required, hits, sent, finish, text, cited, supported } = trace
  const covers = list => required.every(id => list.includes(id))
  if (!covers(hits)) return 'retrieval'
  if (sent === null) return 'unknown'
  if (!covers(sent)) return 'context'
  if (finish === 'length') return 'length'
  if (finish !== 'stop' || !text || cited === null) return 'unknown'
  if (!covers(cited)) return 'citation'
  if (supported === null) return 'unknown'
  return supported ? 'ok' : 'unsupported'
}`
export const contract = [
  'required 是本题必须同时具备的段落 ID。hits 是检索候选，sent 是发给模型的段落。先查候选，再查请求，缺一段就停在这一层。',
  'finish 是结束原因。length 时即使 text 为真（收到部分正文）也记截断。stop 且有正文才继续。缺失记录用 null，空数组表示已知没有段落。',
  'cited 是引用映射回的段落。这里约定每个必要段落都要有引用。先查引用是否齐全，再看人工复核 supported 是否支持所有结论。',
  '按顺序返回第一个能确认的问题。走到缺少必要记录的一步就返回 unknown。仅在上述检查都通过时返回 ok。',
]
export const task = {
  heading: 'RAG 故障定位',
  slug: 'rag-diagnosis',
  goal: '实现 diagnose(trace)，用同一套判断定位多份记录中的第一处问题。核心逻辑由我手写，保留原始记录。',
  steps: contract,
  start: starter,
  solution,
  document: [
    '# RAG 故障定位',
    '这是离线回放，不调模型。Q08 为脱敏实测，sent 按当时路由还原。其余均为教学模拟。',
    ...contract,
    '返回值约定',
    JSON.stringify(labels),
    '验收数据',
    JSON.stringify(tests, null, 2),
    '保留草稿和原始测试，用浏览器打开单页 HTML 即可运行。分别记录实测和模拟，换一处输入复测。',
  ].join('\n\n'),
}

// User code only runs in a disposable worker inside an opaque sandbox. The
// parent compares the returned labels to its own cases. No eval in the app.
export function replayFile(source: string, ranking=false, exercise?:ExerciseTask) {
  const heading = exercise?exercise.heading:ranking ? extra.rankTask.heading : 'RAG 故障定位'
  const before = `"use strict";
self.onmessage = event => {
  try {
    `
  const after = `
    self.postMessage({values:event.data.map(t => String(${exercise?exercise.fn:ranking?'rank':'diagnose'}(t)).slice(0,60))})
  } catch (err) { self.postMessage({error:String(err).slice(0,140)}) }
}`
  const safe = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c')
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; worker-src blob:; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${heading} · 离线复测</title>
<style>body{background:#10131a;color:#edf0f4;font:16px/1.7 system-ui;margin:2em auto;max-width:820px;padding:0 1em}pre{white-space:pre-wrap;overflow-wrap:anywhere;color:#79dcb6}textarea{box-sizing:border-box;width:100%;padding:12px;background:#171c25;color:white;font:14px/1.6 monospace}button{padding:8px 16px}p{color:#ced6e5}</style>
</head><body><h1>${heading}</h1><p>${exercise?"使用模拟记录。":ranking?"首组为 Q05 实测，另九组为模拟。":"Q08 用实测数据，sent 按路由还原。其余为模拟。"}改动只在当前页面有效。</p>
<details><summary>字段和验收记录</summary><pre id="contract"></pre></details>
<textarea aria-label="${exercise?exercise.title:ranking?'排序函数':'排障函数'}" rows="14"></textarea><button>运行复测</button><pre id="results"></pre>
<script>
const tests=${safe(exercise?exercise.tests:ranking?extra.tests:tests)}, labels=${safe(exercise?exercise.labels:ranking?extra.labels:labels)}
const code=document.querySelector('textarea'), button=document.querySelector('button'), results=document.getElementById('results')
code.value=${safe(source)}
document.getElementById('contract').textContent=${safe((exercise?exercise.contract:ranking?extra.contract:contract).join('\n'))}+'\\n'+JSON.stringify(labels,null,2)+'\\n'+JSON.stringify(tests,null,2)
function run(){
  button.disabled=true
  results.textContent='复测中…'
  const url=URL.createObjectURL(new Blob([${safe(before)}, code.value, ${safe(after)}],{type:'text/javascript'}))
  const worker=new Worker(url)
  const timer=setTimeout(()=>finish({error:'运行超时，请检查循环。'}),2200)
  function finish(data){
    worker.terminate()
    clearTimeout(timer)
    URL.revokeObjectURL(url)
    button.disabled=false
    const valid=Array.isArray(data?.values)&&data.values.length===tests.length&&data.values.every(x=>typeof x==='string')
    results.textContent=valid?tests.map((t,i)=>t.name+' '+(data.values[i]===t.expected?'✓':'×')+' '+data.values[i]+' / '+t.expected).join('\\n'):(data?.error||'没有收到有效结果')
    if(parent!==window)parent.postMessage({rag:true,values:valid?data.values:[],error:valid?'':results.textContent},'*')
  }
  worker.onmessage=e=>finish(e.data)
  worker.onerror=e=>{e.preventDefault();finish({error:e.message||'语法错误，请检查函数。'})}
  worker.postMessage(tests.map(t=>t.trace))
}
button.onclick=run
if(parent!==window)run()
</script></body></html>`
}
