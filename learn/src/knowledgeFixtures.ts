// Local examples only. No connection to the document store or practice service.
export function inspectEvaluation(leak: string) {
  const question = '周日几点闭馆？'
  const passages = ['指南第 4 页 · 周日 18 点闭馆。']
  const rubric = '金标 G7 · 答案 18 点，必须引用第 4 页'
  const inputs = [
    ['查询改写', question],
    ['缓存命中', passages.join(' ')],
    ['生成提示', [question, ...passages].join(' ')],
  ].map(([stage, text]) => ({ stage, text: stage === leak ? text + ' ' + rubric : text }))
  return { inputs, rubric, exposed: inputs.find(row => row.text.includes(rubric))?.stage }
}

// The library demo uses a shared login window and a per-actor heavy-operation window.
export function admission(action: 'login' | 'ask', actor: 'A' | 'B', elapsed: number, busy: boolean) {
  const login = action === 'login'
  const limit = login ? 20 : 15
  const previous = Array.from({ length: limit }, (_, i) => ({ actor: 'A', time: i }))
  const recent = previous.filter(hit => (login || hit.actor === actor) && elapsed - hit.time < 60)
  const reason = !login && busy && actor === 'A' ? '上次任务仍在运行'
    : recent.length >= limit ? '一分钟额度已用完' : ''
  return { used: recent.length, limit, reason }
}

export function readAfter(change: 'current' | 'revoked' | 'deleted', stalePreview: boolean) {
  const versions = ['指南 v1', '指南 v2']
  const current = versions[1]
  const removed = change === 'deleted'
  const canRead = change !== 'revoked'
  const stored = removed ? ['公告'] : [...versions, '公告']
  const references = removed ? [] : [versions[0]]
  const readable = (id: string) => stored.includes(id) && (id === '公告' || canRead)
  // A cached ID must still pass a fresh read check.
  const cache = [versions[0]]
  return {
    search: [current, '公告'].filter(readable),
    history: references.filter(readable),
    direct: versions.filter(readable),
    cache: stalePreview ? cache : cache.filter(readable),
    retained: stored.filter(id => id !== '公告').length,
  }
}

type Fact = { source: string; entity: string; rule: string }
const initial: Fact[] = [
  { source: '甲1', entity: '客服工作台前端', rule: '固定采样 10%' },
  { source: '甲1', entity: '客服工作台', rule: '需要登录' },
  { source: '乙1', entity: '客服工作台', rule: '需要登录' },
  { source: '乙1', entity: '客服中台', rule: '提供接口' },
]
const revision: Fact[] = [{ source: '甲2', entity: '客服工作台', rule: '固定采样 20%' }]

function edges(facts: Fact[], merge: boolean) {
  const result = new Map<string, string[]>()
  for (const { entity, rule, source } of facts) {
    const node = entity === '客服工作台前端' || (entity === '客服中台' && merge)
      ? '客服工作台' : entity
    const key = node + ' → ' + rule
    result.set(key, [...new Set([...(result.get(key) ?? []), source])].sort())
  }
  return [...result].map(([key, sources]) => key + ' · ' + sources.join('、')).sort()
}

export function compareGraph(merge: boolean, operation: 'initial' | 'update' | 'delete', appendOnly: boolean) {
  const next = operation === 'initial' ? initial.filter(f => f.source === '甲1') : operation === 'update' ? revision : []
  const unchangedDocs = initial.filter(f => f.source === '乙1')
  const retained = initial.filter(f => appendOnly || f.source !== '甲1')
  const actual = edges([...retained, ...next], merge)
  const rebuilt = edges([...next, ...unchangedDocs], merge)
  return {
    actual, rebuilt,
    different: actual.join('\n') !== rebuilt.join('\n'),
    mixed: actual.some(edge => edge.startsWith('客服工作台 → 提供接口')),
  }
}
