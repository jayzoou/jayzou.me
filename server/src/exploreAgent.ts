import { randomUUID } from 'node:crypto'
import type { UIMessageChunk } from 'ai'
import type { ExploreContext } from '../../shared/explore/context.js'
import { propose } from '../../shared/explore/proposal.js'

export function* proposalParts(context: ExploreContext, raw: unknown): Generator<UIMessageChunk> {
  const proposal = propose(context, raw)
  const id = randomUUID()
  yield { type: 'text-start', id }
  yield { type: 'text-delta', id, delta: proposal ? '请核对下面的演示方案。确认后只会改变当前实验副本。'
    : '没能生成有效方案。请一次描述一个目标，参数要在实验控件的范围内。未修改实验。' }
  yield { type: 'text-end', id }
  if (proposal) yield { type: 'data-proposal', data: proposal }
}
