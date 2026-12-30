import type { TraceEvent } from '../../../shared/ai/trace'
import { sourceLimit, threshold } from '../../../shared/ai/ranking'
import type { TurnTrace } from './chatTrace'

export type AuditIntent = 'route' | 'sources' | 'model' | 'usage'

// Only questions about the act of answering. Do not steal questions about the
// article, the author's experiments, or how models work in general.
export function auditIntent(text: string): AuditIntent | undefined {
  const q = text.normalize('NFKC').toLowerCase().replace(/\s/g, '').replace(/[?!.。]+$/, '')
    .replace(/^(?:请问|请|那)?(?:阿橘,?)?/, '')
  if (/^(?:你)?(?:刚才|刚刚|这次|上次)?(?:你)?(?:为什么|为啥|为何)(?:要|会|给我)?(?:推荐|选中?|选择|选了|推荐了|返回了?)(?:的)?(?:这|那)(?:一|几)?篇(?:文章)?(?:呢)?$/.test(q)
    || /^(?:你)?(?:刚才|这次)?(?:这|那)(?:一|几)?篇(?:文章)?(?:是)?(?:怎么|如何|为什么)(?:被)?(?:选|推荐)(?:出来|中)?的?$/.test(q)) return 'sources'
  const subject = /^你?(?:刚才|刚刚|上次|这次|本次|这轮|这回|本轮|上一轮|上轮)?你?的?(?:(?:上|这|那)一?(?:个|条|次|轮|段|句))?(?:回复|回答|答复)?时?,?/
  const rest = q.replace(subject, '')
  if (rest === q && /^(?:怎么|如何|为什么|为何|为啥)/.test(q)) return
  if ((rest !== q && /^(?:花了多少钱|收费了吗|消耗了多少token|扣费了吗|花了多少额度)$/.test(rest))
    || /^(?:使用|用|调用)(?:的|了)?(?:(?:哪个|什么)(?:大模型|模型|llm)|多少token)(?:吗|呢)?$/.test(rest)) return 'usage'
  if (rest !== q && /^(?:是)?(?:怎么|如何)(?:答|回复|回答|生成|处理)(?:出来)?的$|^(?:走了什么流程|怎么回事|为什么(?:会)?(?:回退|降级|中断|停止|没用模型))$/.test(rest)
    || /^(?:拆开|回放)(?:刚才|上次|这次)?(?:这|上|那)?一?(?:条|次|个)?(?:回复|回答)$/.test(q)) return 'route'
  const action = rest.replace(/^你?(?:为什么|为啥|怎么)?(?:真的?|到底|有没有|是否|是不是|一共|总共|有|还|没|没有){0,3}/, '')
  if (/^(?:使用|用|发起|请求|调用?|走)(?:过|了|的)?(?:几次|多少次)?(?:大模型|模型|llm|ai|工具)(?:生成|服务|请求|调用)?(?:几次|多少次|了吗|了|吗|么|呢|没有|没|的)?$/.test(action)
    || /^(?:大模型|模型|llm|工具)(?:请求|调用|调|用)了?(?:次数|几次|多少次|是多少)(?:呢)?$/.test(action)
    || /^(?:大模型生成的|模型请求有几次|有几次模型请求|有工具卡为什么没(?:调|用)模型)$/.test(rest.replace(/^是不是/, ''))) return 'model'
}

export const fallbackReasons = {
  offline: '生成服务未开启', quota: '可用额度不足', timeout: '模型回复超时', provider: '生成服务暂时不可用',
}
export const outcomes = {
  complete: '已完成', stopped: '用户停止', interrupted: '回复中断', limited: '请求受限',
  timeout: '请求超时', unavailable: '服务不可用', offline: '网络离线', request: '请求失败',
}

export function summarizeReply(trace: TurnTrace, recorded = false) {
  const events = trace.events.map(row => row.event)
  const route = events.find(e => e.stage === 'route')?.mode
  const fallback = events.find(e => e.stage === 'fallback')?.reason
  const models = events.filter(e => e.stage === 'model').length
  const cards = events.filter(e => e.stage === 'tool' && e.phase === 'result').length
  const direct = route === 'direct' && !fallback && !models
  // Only the bundled, independently recorded demo predates the receipt.
  const complete = trace.outcome === 'complete' && trace.streamEnd !== undefined && !trace.incomplete
    && (trace.verified || (recorded && direct)) && (direct || !!fallback || (route === 'live' && models > 0))
  const count = complete ? models + ' 次' : models ? '至少 ' + models + ' 次' : '未知'
  const mode = fallback ? '站内回退' : direct ? '站内直达' : route === 'live' || models ? '模型流程' : '路径未知'
  const reason = fallback ? fallbackReasons[fallback] + '，改用站内资料。'
    : direct ? (complete ? '这次没用大模型。' : '') + (cards ? '卡片由站点附上，工具消息用来展示结果。' : '站点直接组织回复。')
      : models ? '记录的是请求发起，无法据此确认服务商已返回或计费。' : '仅凭回复内容无法确定是否调用模型。'
  const state = trace.finishReason === 'length' ? '达到生成长度上限'
    : trace.finishReason === 'content-filter' ? '内容被过滤' : trace.outcome ? outcomes[trace.outcome] : '进行中'
  return { route, fallback, models, cards, direct, complete, count, mode, reason, state }
}

const basis = { alias: '命中文章别名', featured: '按 Jay 的精选顺序', choices: '请读者确认候选', reading: '定位到指定资料' }

export function searchRule(search: Extract<TraceEvent, { stage: 'search' }>) {
  const { catalog, ranking, basis: rule } = search
  if (catalog) return '目录命中 ' + catalog.matched + ' 项。文章排在作品前，再比较标题、名称和独立英文词，平分按目录顺序。'
  if (ranking) {
    const cutoff = ranking.cutoff ?? threshold(ranking.candidates[0]?.score ?? 0)
    return (ranking.algorithm ? 'BM25 至少命中 ' + ranking.required + ' 个词' : '关键词须命中 ' + ranking.required + ' 组')
      + '，' + ranking.matched + (ranking.unit === 'passage' ? ' 个片段' : ' 篇') + '通过初筛。保留线 ' + cutoff + ' 分' + (ranking.algorithm ? '' : '，符合条件的同类文章可放宽到 2 分') + '，最多 ' + sourceLimit + (ranking.unit === 'passage' ? ' 个片段。' : ' 篇。')
  }
  return rule ? basis[rule] + '。' : search.method === 'reference' ? '按已选来源定位。'
    : search.method === 'list' ? '按知识库顺序取前三篇，未计算相关分。' : '未记录筛选条件。'
}
