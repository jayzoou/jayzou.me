import type { SdkExperiment } from './sdkState.js'

// The project preview and the full SDK lab share the same save and acknowledgement rules.
export function sessionCommit({ finish, lock, stage }: Pick<SdkExperiment, 'finish' | 'lock' | 'stage'>) {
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
  return { a, b, concurrent, committed, receipt, revision, saved }
}
