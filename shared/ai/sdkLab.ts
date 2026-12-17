import { z } from 'zod'
import { questions } from './sdkQuestions.js'
import { levels, topics, type SdkExperiment } from './sdkState.js'

const chunks = ['','','你好','青','梧','']
export function protocolRun(e: SdkExperiment) {
  const { frame, failure, protocol } = e
  const raw = protocol !== 'SDK 转换'
  const invalid = failure === '参数错误'
  const badKey = failure === '上游 401'
  const retry = failure === '重做失败'
  const wrong = protocol === '直接接 useChat' && !invalid
  const delta = chunks[frame]
  const upstream = !frame ? null : frame === 5 ? '[DONE]' : { choices: [{ delta: delta ? { content: delta } : { role: 'assistant' } }] }
  const ui = !frame ? null : frame === 5 ? ['text-end', 'finish', '[DONE]'] : frame === 1 ? ['start','text-start']
    : { type: 'text-delta', id: 't1', delta }
  const http = invalid ? 400 : badKey && raw ? 502 : 200
  const failed = failure !== '正常' || wrong
  const content = chunks.slice(0, frame + 1).join('')
  const bubble = retry ? '旧答复 · 你好青梧' : invalid || badKey || wrong ? '' : content
  const state = invalid ? '请求被拒绝' : badKey ? (raw ? '代理返回错误' : '流内 error → [DONE]') :
    wrong ? '缺少 UI 事件类型' : retry ? '已恢复上次答复' : failed ? failure :
      frame === 5 ? '流已结束' : frame === 0 ? '等待响应' : '接收中'
  return { http, bubble, state, upstream: invalid || retry ? null : badKey ? 401 : upstream,
    received: invalid || retry ? null : badKey ? (raw ? null : [{ type: 'error' }, '[DONE]']) : raw ? upstream : ui,
    cursor: invalid ? 'input' : badKey ? 'model' : retry || failed && !wrong ? 'restore' : wrong ? 'adapt'
      : frame === 0 ? 'send' : frame === 1 ? 'generate' : frame === 5 ? 'finish' : 'paint' }
}

const query = z.strictObject({
  topic: z.enum(topics), difficulty: z.enum(['easy','medium','hard']), count: z.int().min(1).max(5),
})
export function toolRun({ topic, difficulty, count, phase }: SdkExperiment) {
  const input = { topic, difficulty, count }
  const parsed = query.safeParse(input)
  const issues = parsed.success ? [] : parsed.error.issues.map(i => i.path.join('.'))
  const matches = parsed.success ? questions.filter(q => q.topic === topic && q.difficulty === difficulty) : []
  const step = parsed.success ? phase : Math.min(1, phase)
  const result = step >= 2 ? matches.slice(0, count) : undefined
  const ids = result?.map(q => q.id)
  return { input, step, issues, candidates: step >= 2 ? matches.length : undefined, result,
    calls: step === 3 ? 2 : 1, cursor: ['plan','validate','lookup','card'][step],
    output: step === 3 ? (ids?.length ? '按题库顺序出题 · ' + ids.join('、') : '没有匹配题，请调整条件') : undefined }
}

export const criteria = ['概念','机制','影响','取舍']
export const points = { missing: 0, partial: 12, clear: 25 }
const level = z.enum(levels)
const schema = z.strictObject({ concept: level, mechanism: level, impact: level, tradeoff: level })
export function gradeRun(e: SdkExperiment) {
  const [concept, mechanism, impact, tradeoff] = e.levels
  const good = { concept, mechanism, impact, tradeoff }
  const raw = e.output === '缺少字段' ? { concept, mechanism, impact } :
    e.output === '非法等级' ? { ...good, impact: 'excellent' } : good
  const http = e.output === '网络异常' ? 502 : e.output === '用户取消' ? 408 : e.output === '超时' ? 504 : undefined
  const parsed = schema.safeParse(raw)
  const retryable = !http && (!parsed.success || e.output === '输出截断')
  const corrected = retryable && e.retried
  const accepted = !http && (!retryable || corrected)
  const values = accepted ? e.levels.map(l => points[l]) : undefined
  return { raw: http ? null : e.output === '输出截断' ? '{"criteria":{"concept":' : raw, http: accepted ? 200 : http,
    corrected, retryable, values, score: values?.reduce((a,b) => a+b,0), criteria: accepted ? good : undefined,
    cursor: accepted ? 'score' : retryable ? 'repair' : 'object' }
}

export function sessionRun(e: SdkExperiment) {
  const { finish, lock, refreshed, stage } = e
  const concurrent = finish === 'A 先提交' || finish === 'B 先提交'
  let revision = 4
  let saved = '原有历史'
  function submit(tab: string) {
    if (lock && revision !== 4) return 'stale_chat'
    saved = tab + ' 的答复'
    revision = 5 // Both transactions start with session.revision = 4.
    return '已确认 · v5'
  }
  let b = '等待 · v4'
  let a = stage === 0 ? '已出字 · v4' : '待提交 · v4'
  if (stage >= 1 && finish === '提交前停止') a = '停止 · v4'
  else if (stage >= 2) {
    if (finish === 'B 先提交') b = submit('B')
    a = finish === '提交失败' ? 'history_save_failed' : submit('A')
    if (finish === 'A 先提交') b = submit('B')
  }
  const committed = a.startsWith('已确认')
  const receipt = committed && stage === 3 && finish !== '回执丢失'
  if (committed && !receipt) a = '未确认 · v4'
  const first = ['问题 1', '答复 1']
  const history = [[],first,[...first,'问题 2','答复 2'],[...first,'问题 2','新答复 2']][e.historyIndex]!
  const pending = e.historyIndex === 2 ? history.slice(0,-1) : [...history,'问题 ' + (history.length/2 + 1)]
  const total = e.load + e.generation + e.save
  const timeout = total <= e.duration ? '完成' : e.load > e.duration ? '读历史超时' :
    e.load + e.generation > e.duration ? '生成超时' : '保存超时'
  return { a, b, concurrent, committed, receipt, revision, saved, history, pending,
    reload: refreshed ? saved + ' · v' + revision : undefined, overwritten: stage >= 2 && concurrent && !lock, total, timeout,
    cursor: refreshed ? 'load' : stage < 2 ? 'gate' : concurrent ? 'commit' : committed && !receipt ? 'receipt' :
      finish === '提交前停止' ? 'gate' : finish === '提交失败' ? 'commit' : 'confirm' }
}

export function runLab(path: string, e: SdkExperiment) {
  switch (path) {
    case 'protocol': return protocolRun(e)
    case 'tools': return toolRun(e)
    case 'grade': return gradeRun(e)
    default: return sessionRun(e)
  }
}
