import { Suspense, useState } from 'react'
import type { ExploreContext } from '../../../shared/explore/context'
import type { Action, ActionRequest } from '../../../shared/explore/actions'
import { propose, type Proposal } from '../../../shared/explore/proposal'
import { features } from '../../../shared/explore/features'
import { describeChanges, explainFacts } from '../../../shared/explore/facts'
import type { Experiment } from '../../lib/explore/experiment'
import { adapters } from './ExperimentView'
import styles from './Explore.module.css'

const names = { set: '调整实验', undo: '撤销上一步', redo: '重做上一步', reset: '恢复原版' }

export default function AgentCard({ proposal, experiment, sent, current, openExperiment, record }: {
  proposal: Proposal; experiment: Experiment; sent: ExploreContext; current: ExploreContext; openExperiment: () => void
  record: (summary: string) => void
}) {
  const [status, setStatus] = useState('')
  const [receipt, setReceipt] = useState<{ snapshot: ExploreContext; title: string; detail: string }>()
  const state = experiment.snapshot()
  const feature = features.find(f => f.id === state.feature)
  const checked = propose(sent, proposal.plan)
  if (status) return <small role="status">{status}</small>
  if (!feature || !checked || proposal.feature !== state.feature || proposal.version !== state.version ||
      proposal.revision !== sent.revision || checked.feature !== proposal.feature || checked.version !== proposal.version)
    return <small role="status">方案与当前实验不匹配，未执行。</small>

  function apply(request: ActionRequest) {
    const result = experiment.dispatch(request)
    if (!result.ok) { setStatus('实验已变化，未执行。请重新提问。'); return }
    const next = result.state
    const snapshot = { ...current, revision: next.revision, operation: next.operation, values: next.values,
      previous: result.before, compare: next.compare }
    const facts = explainFacts(snapshot)
    const description = describeChanges(facts, result.before, next.values)
    const comparison = next.compare === state.compare ? '' : next.compare ? '已开启原版对比' : '已关闭原版对比'
    const title = [description, comparison].filter(Boolean).join('，')
    const detail = description ? facts.effect : '参数保持不变。' + (next.compare
        ? current.spot ? '两只小猫共用同一个光点，左侧是原版。' : '灰色虚线是原版，橙色实线是当前连线。'
        : '现在只显示实验版。')
    setReceipt({ snapshot, title, detail })
    record('已应用 · ' + title + '。' + detail)
  }

  if (receipt) {
    const View = adapters[state.feature].view
    const fresh = receipt.snapshot.revision === current.revision && JSON.stringify(receipt.snapshot.spot) === JSON.stringify(current.spot)
    return <section className={styles.plan} aria-label="演示结果">
      <strong role="status">已应用 · {receipt.title}</strong>
      {!fresh && <small>这是当时的演示结果，当前实验已变化。</small>}
      {fresh && <Suspense fallback={<small>正在加载演示…</small>}>
        <div className={styles.stage} inert>
          <View experiment={experiment} values={state.values} compare={state.compare}
            spot={current.spot ?? { x: 0, y: 0 }} setSpot={() => {}} />
        </div>
      </Suspense>}
      <div>{receipt.detail}</div>
      <div className={styles.suggestions}>
        {fresh && <button type="button" onClick={() => apply({ ...state, action: { type: state.operation === 'undo' ? 'redo' : 'undo' } })}>
          {state.operation === 'undo' ? '重做这一步' : '撤销这一步'}
        </button>}
        <button type="button" onClick={openExperiment}>进入实验 →</button>
      </div>
    </section>
  }
  if (JSON.stringify(sent) !== JSON.stringify(current)) return <small role="status">方案已过期，请根据当前实验重新提问。</small>
  const { plan } = checked
  const action: Action = plan.type === 'set'
    ? { type: 'set', values: plan.values ?? {}, compare: plan.compare } : { type: plan.type }
  const request = { feature: state.feature, version: state.version, session: state.session, revision: sent.revision, action }
  const preview = experiment.preview(request)
  if (!preview.ok) return <small role="status">{preview.reason === 'empty' ? '没有可用的历史记录。' : '当前状态无需更改。'}</small>
  return <section className={styles.plan} aria-label="待确认的演示">
    <strong>{names[action.type]} · {feature.title}</strong>
    <div>{describeChanges(feature, state.values, preview.values)}</div>
    {preview.compare !== state.compare && <div>{preview.compare ? '开启原版对比' : '关闭原版对比'}</div>}
    <div className={styles.suggestions}>
      <button type="button" onClick={() => apply(request)}>确认演示</button>
      <button type="button" onClick={() => {
        setStatus('已取消，实验保持不变。')
        record('已取消演示，实验保持不变。')
      }}>取消</button>
    </div>
  </section>
}
