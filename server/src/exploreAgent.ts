import { randomUUID } from 'node:crypto'
import type { UIMessageChunk } from 'ai'
import { contractVersion } from '../../shared/ai/contracts.js'
import type { ExploreContext } from '../../shared/explore/context.js'
import { propose, type Plan } from '../../shared/explore/proposal.js'

// A deliberately limited offline vocabulary. Never interpret prose as executable steps.
export function mockPlan(query: string, context: ExploreContext): Plan | null | undefined {
  const text = query.replace(/\s/g, '').replace(/[。！!]+$/, '')
  if (/为什么|如何|怎么|解释|讲讲|会怎样|如果|假如|原理|不要改|别改|[？?]$/.test(text)) return
  if (/^(请|帮我)?(撤销|撤回|退回|回退|取消上一步)(上一步|上次操作|刚才的操作|刚才的调整|刚才|一步|操作)?$/.test(text)) return { type: 'undo' }
  if (/^(请|帮我)?重做(上一步|刚才的操作|一步)?$/.test(text)) return { type: 'redo' }
  if (/^(请|帮我)?(恢复原版|重置|恢复默认|还原)(参数)?$/.test(text)) return { type: 'reset' }
  if (/脚本|代码|网页|跳转|删除|https?:|执行|发送|上传|下载/.test(text)) return null
  const plan: Plan = { type: 'set' }
  const values: NonNullable<Plan['values']> = {}
  const cat = context.feature === 'interactive-cat'
  if (cat ? /图谱|曲线|控制点|起点|终点/.test(text) : /小猫|转头|瞳孔|胡须/.test(text)) return null
  if (/对比|比较/.test(text)) plan.compare = !/(取消|关闭|停止|不要|退出|关掉).{0,3}(对比|比较)/.test(text)
  if (/辅助线|视线|切线|控制点与切线/.test(text)) {
    if (/隐藏|关闭|关掉|不显示/.test(text)) values.guides = false
    else if (/显示|打开|开启/.test(text)) values.guides = true
  }
  if (cat) {
    if (/更灵敏|灵敏一点|调灵敏/.test(text)) {
      values.rotation = Number(context.values.rotation) + 4
      values.radius = Number((Number(context.values.radius) + .5).toFixed(1))
    }
    if (/别转头|不要转头|不转头|头不动|头别动|头保持不动|只动眼|只让眼睛|关闭转头|转头关掉/.test(text)) values.rotation = 0
    if (/反向/.test(text)) values.direction = 'away'
    else if (/正向|跟随光点/.test(text)) values.direction = 'toward'
  } else {
    if (/横向|水平/.test(text)) values.axis = 'horizontal'
    else if (/纵向|垂直/.test(text)) values.axis = 'vertical'
  }
  const names = cat ? { rotation: '转头|转角|头部旋转', radius: '瞳孔|半径', shift: '胡须|鼻尖|位移' }
    : { first: '起点|第一个控制点', second: '终点|第二个控制点' }
  let matched = 0
  for (const [key, name] of Object.entries(names)) {
    const match = text.match(new RegExp('(?:' + name + ')(?:控制距离|角度|幅度|活动半径|半径|位移|距离|的|与鼻尖)*(?:设置为|设为|改为|改成|调到|调成|调整到|调整为|为|到|增加|减少)?(-?[0-9]+[.]?[0-9]*)'))
    if (!match) continue
    matched++
    const delta = match[0].includes('增加') ? 1 : match[0].includes('减少') ? -1 : 0
    const value = Number(match[1])
    Object.assign(values, { [key]: delta ? Number((Number(context.values[key]) + delta * value).toFixed(8)) : value })
  }
  if (matched !== (text.match(/-?\d+(?:\.\d+)?/g)?.length ?? 0)) return null
  if (Object.keys(values).length) plan.values = values
  if (plan.values || plan.compare !== undefined) return plan
  if (/调整|调到|改成|演示|设置|帮我/.test(text)) return null
}

export function* proposalParts(context: ExploreContext, raw: unknown): Generator<UIMessageChunk> {
  const proposal = propose(context, raw)
  const id = randomUUID()
  yield { type: 'text-start', id }
  yield { type: 'text-delta', id, delta: proposal ? '请核对下面的演示方案。确认后只会改变当前实验副本。'
    : '没能生成有效方案。请一次描述一个目标，参数要在实验控件的范围内。未修改实验。' }
  yield { type: 'text-end', id }
  if (proposal) yield { type: 'data-proposal', data: proposal }
}

export async function* mockProposal(context: ExploreContext, raw: unknown): AsyncGenerator<UIMessageChunk> {
  yield { type: 'start', messageId: randomUUID(), messageMetadata: { simulated: true, contractVersion } }
  yield* proposalParts(context, raw)
  yield { type: 'finish', finishReason: 'stop' }
}
