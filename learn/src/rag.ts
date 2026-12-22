import { href } from './course'

export const ragId = 'rag-first-failure'
export const diagnosis = href('verify') + '#diagnose'
export const projectLink = '/projects/?lesson=rag-diagnosis'
export const practiceLink = '/practice/?id=' + ragId + '&mode=blind'
export const blogPath = '/posts/ai/rag-knowledge-base/#rag=verify.diagnose.0.5.000000000'
export const practiceVariant =
  '仍是同一道题，候选里有规则和例外。这次没有保存请求快照，收到 HTTP 200 后连接断开，正文为空，也没有结束原因。现在最多能确认什么？先补哪条记录？'
export const variantGuide =
  '候选齐全只能排除这次候选漏召。没有请求快照，不能确定例外是否发出。没有结束事件，也不能断定截断。按同一请求标识对齐实际 evidence、服务端结束事件和客户端断开时间。'

export type Trace = {
  required: string[]
  hits: string[]
  sent: string[] | null
  finish: 'stop' | 'length' | null
  text: boolean
  cited: string[] | null
  supported: boolean | null
}

// Q08 preserves the two required groups and the observed ranks. The evidence
// payload is reconstructed from the matching route, not a wire capture.
export const record: Trace = {
  required: ['A', 'B'],
  hits: ['A', 'B', 'C', 'D', 'E'],
  sent: ['A', 'B', 'C', 'D', 'E'],
  finish: 'length',
  text: false,
  cited: null,
  supported: null,
}

export const labels = {
  retrieval: '候选缺关键段落',
  context: '请求漏了证据',
  length: '生成达到长度限制',
  citation: '引用指错段落',
  unsupported: '原文不支持结论',
  unknown: '记录不足，暂时无法定位',
  ok: '这几项检查都通过',
}
export type Verdict = keyof typeof labels
export const traceKey = 'jay.rag.diagnosis.v1'
export const taskKey = 'jay.studio.v1.rag-diagnosis'
export type Result = { count: number; total: number; referenceSeen: boolean; testedAt: number }
export function describe(result: Result) {
  return (
    'RAG 排障实作 · ' +
    result.count +
    '/' +
    result.total +
    ' 项通过' +
    (result.referenceSeen ? ' · 看过参考实现' : ' · 本次未打开参考实现')
  )
}
