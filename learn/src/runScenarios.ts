import data from './research.json'

// Each worker holds its own snapshot. The checkpoint models a single conditional update.
type Worker = '甲' | '乙'
type Ticket = { revision: number; until: number }
type Race = {
  revision: number
  now: number
  owner?: Worker
  tickets: Partial<Record<Worker, Ticket>>
  used: number
  outcome?: '取消' | Worker
  log: string[]
}
export function initialRace(): Race {
  return { revision: 2, now: 0, tickets: {}, used: 2, log: [] }
}
type Action = { type: 'claim' | 'commit'; worker: Worker } | { type: 'cancel' } | { type: 'tick' } | { type: 'reset' }
export function race(state: Race, action: Action): Race {
  if (action.type === 'reset') return initialRace()
  const { revision, owner, tickets, now, used, outcome } = state
  const record = (message: string, patch: Partial<Race> = {}) =>
    ({ ...state, ...patch, log: [...state.log.slice(-5), message] })
  if (action.type === 'tick') return record('时钟前进 5 秒。', { now: now + 5 })
  if (action.type === 'cancel') {
    if (outcome) return record('任务已结束，不改历史。')
    return record('取消已保存，所有旧凭据失效。', { revision: revision + 1, outcome: '取消' })
  }
  const worker = action.worker
  const ticket = tickets[worker]
  if (action.type === 'commit') {
    if (!ticket) return record(worker + '没有领取任务。')
    if (outcome === '取消') return record(worker + '迟到，取消后拒收。')
    if (outcome) return record(worker === outcome ? '已收到这份回执，不重复记账。' : worker + '版本过期，不覆盖赢家。')
    if (ticket.revision !== revision || worker !== owner) return record(worker + '版本过期，丢弃旧结果。')
    if (ticket.until <= now) return record(worker + '租约已到期，禁止写入。')
    return record(worker + '提交成功，原子保存回执和证据。', { revision: revision + 1, outcome: worker })
  }
  if (outcome) return record('任务已结束，直接读取已有状态。')
  if (owner && (tickets[owner]?.until ?? 0) > now) return record(owner + '仍持有租约，不能重复领取。')
  if (used >= 6) return record('预算用尽，不能再分发。保留 A。')
  const next = { revision: revision + 1, until: now + 5 }
  return record(worker + '领取 v' + next.revision + '，预扣一次尝试。', {
    revision: next.revision, owner: worker, used: used + 1, tickets: { ...tickets, [worker]: next },
  })
}

export const workflows = ['接手仓库，盘点依赖和组件', '解释组件候选的含义', '只列出组件候选']
export const scopes = ['获准的仓库', '只允许读清单', '未获准的仓库']
export const channels = ['日志写 stderr', '日志混入 stdout']
export function hostTrace(job: number, scope: number, channel: number) {
  const skill = job === 0
  const requested = skill ? ['analyzePackageJson', 'listComponents'] : job === 2 ? ['listComponents'] : []
  const permitted = requested.filter(name => scope === 0 || (scope === 1 && name === 'analyzePackageJson'))
  const blocked = requested.filter(name => !permitted.includes(name))
  const stdout: string[] = []
  const stderr: string[] = []
  const calls: string[] = []
  if (permitted.length) {
    // Protocol excerpts only. The host stops this example on a non-frame line.
    const log = 'server ready'
    if (channel === 0) stderr.push(log)
    else stdout.push(log)
    stdout.push(JSON.stringify({ jsonrpc: '2.0', id: 1, result: { tools: ['analyzePackageJson', 'listComponents'].map(name => ({ name })) } }))
    try {
      const frames: unknown[] = stdout.map(line => JSON.parse(line))
      const frame = frames[0]
      if (frames.length === 1 && frame && typeof frame === 'object' &&
          'jsonrpc' in frame && frame.jsonrpc === '2.0' && 'id' in frame && frame.id === 1) calls.push(...permitted)
    } catch {
      // A diagnostic in stdout was not a JSON-RPC frame. Do not dispatch any calls.
    }
  }
  const status = !requested.length ? '直接解释' : !permitted.length ? '权限拒绝'
    : !calls.length ? '协议流污染' : blocked.length ? '部分完成' : '调用成功'
  return { skill, blocked, stdout, stderr, calls, status }
}

// T02 projection. Display the recorded IDs unchanged. Only an explicit new run allocates IDs.
export const saved = data.pages[0]
export function simulateRun(id: string, missing: boolean) {
  const results = saved.results.map((row, i) => ({
    name: row.name, id: id + '-c' + (i + 1),
    code: missing && i === 1 ? 'NO_BODY' : 'OK',
    ref: missing && i === 1 ? '' : id + '-e' + (i + 1),
  }))
  const lines = saved.lines.filter(line => results[line.ref - 1]?.ref)
  return { id, results, lines, step: results.length + 1 }
}
