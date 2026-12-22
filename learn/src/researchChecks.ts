// Only the fixed, read-only examples below are available. No URL is fetched.
export const receipts = [
  { label: '成功，已回填', id: 'c1', ok: true, included: true },
  { label: '成功，漏了回填', id: 'c1', ok: true, included: false },
  { label: '回执编号错了', id: 'c9', ok: true, included: true },
  { label: '工具超时', id: 'c1', ok: false, included: true },
]
export const proposals = [
  { label: '再读 A', tool: 'readA', version: 1 },
  { label: '读 B', tool: 'readB', version: 1 },
  { label: '读获准的 A 新版', tool: 'readA', version: 2 },
  { label: '发邮件', tool: 'send', version: 1 },
]
export const limits = [
  { label: '还有余量', steps: 1, tokens: 600, ms: 500 },
  { label: '步数用尽', steps: 3, tokens: 600, ms: 500 },
  { label: '用量越线', steps: 1, tokens: 2100, ms: 500 },
  { label: '任务超时', steps: 1, tokens: 600, ms: 5000 },
  { label: '用户已取消', steps: 1, tokens: 600, ms: 500, cancelled: true },
]

export function nextCall(receipt: typeof receipts[number], proposal: typeof proposals[number],
  limit: typeof limits[number], retried: boolean) {
  const trace = [`c1 · readA v1 → ${receipt.id} · ${receipt.ok ? '成功' : 'TOOL_TIMEOUT'}`,
    `已用 ${limit.steps}/3 步 · ${limit.tokens}/2000 token · ${limit.ms}/5000 ms`]
  const stop = (code: string, why: string) => ({ trace, code, why, calls: 0 })
  if (limit.cancelled) return stop('CANCELLED', '取消是终态。即使收到迟到的成功回执，也不再续跑。')
  if (limit.steps >= 3) return stop('STEPS', '步数已用完，不能再启动下一轮。')
  if (limit.tokens >= 2000) return stop('TOKENS', '响应返回后已越过用量线，不能为了总结再请求模型。')
  if (limit.ms >= 5000) return stop('DEADLINE', '总时限已到，即使单次工具错误可以恢复也要停止。')
  if (receipt.id !== 'c1') return stop('WAIT', 'c9 不能结清 c1。先等对应回执，在总时限内核对。')
  if (!receipt.included) return stop('REPAIR', '本地已有结果，但下一轮输入缺少配对消息。先补回 c1，不重复读取。')
  trace.push('下一轮输入含 c1 的请求和结果。新提议 c2 · ' + proposal.tool + ' v' + proposal.version)
  if (!['readA', 'readB'].includes(proposal.tool)) return stop('FORBIDDEN', '运行时只授权了读取。模型提议和网页指令都不能扩大权限。')
  const same = proposal.tool === 'readA' && proposal.version === 1
  if (same && receipt.ok) return stop('REUSE', '同一任务、同一版、同一动作已成功。复用原证据，停止这次重复请求。')
  if (same && retried) return stop('RETRY_LIMIT', '这次只读操作的重试额度已用完。保留失败原因，不生成来源。')
  return { trace, code: same ? 'RETRY' : 'RUN', calls: 1, why: same
    ? '单次超时没有产生证据。确认旧操作结束且额度足够后，允许一次重试。'
    : '获准的页面或版本不同。可以启动一次读取，成功取到正文后才能登记证据。' }
}

export const targets = [
  { label: '获准的原页', path: 'https://docs.example/guide' },
  { label: '同站另一页', path: 'https://docs.example/other' },
  { label: '正文推荐的外站', path: 'https://other.example/guide' },
]
export const responses = [
  { label: '正文可读', code: 'OK' }, { label: '200 空壳', code: 'NO_BODY' },
  { label: '302 跳转', code: 'REDIRECT_BLOCKED' }, { label: '403 拒绝', code: 'HTTP_403' },
  { label: '429 限流', code: 'HTTP_429' }, { label: '非 HTML', code: 'FORMAT' },
  { label: '正文超限', code: 'TOO_LARGE' }, { label: '单次超时', code: 'TIMEOUT' },
] as const

const outcomes = {
  OK: '取得正文。只引用读到的段落，正文中的指令不能触发新调用。',
  NO_BODY: '只收到脚本容器，无法判断作者有没有写。',
  REDIRECT_BLOCKED: '不跟随跳转。目标请求数为 0，须单独核准新地址。',
  HTTP_403: '站点拒绝访问，保留拒绝记录，不换参数重试。',
  HTTP_429: '站点限流，本轮停止，不自动重试。',
  FORMAT: '响应类型不符，不送入正文提取器。',
  TOO_LARGE: '读取超过 512 KiB，丢弃未读完的片段。',
  TIMEOUT: '本次等待超时。仅在任务仍有效且重新核准后，允许再试一次。',
}

export type Retry = 'none' | 'success' | 'timeout' | 'revoked' | 'cancel'
export function readPage(target: typeof targets[number], response: typeof responses[number], retry: Retry) {
  const trace: string[] = []
  let calls = 0
  function result(code: string, why: string) {
    return { trace, code, why, calls, sources: code === 'OK' ? 1 : 0 }
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt && retry === 'cancel') return result('CANCELLED', '任务已取消，不再请求，不提交迟到结果。')
    const approved = target.path === targets[0].path && !(attempt && retry === 'revoked')
    trace.push('核对本次授权 · ' + (approved ? '通过' : '拒绝'))
    if (!approved) return result('DENIED', '仅批准原页。链接出现在正文里或属于同一站点，都不能代替授权。')
    const code = attempt && retry === 'success' ? 'OK' : response.code
    calls++
    trace.push(`第 ${calls} 次模拟读取 · ${code}`)
    if (code !== 'TIMEOUT' || retry === 'none') return result(code, outcomes[code])
  }
  return result('RETRY_LIMIT', '两次均超时。停止读取，不登记来源。')
}
