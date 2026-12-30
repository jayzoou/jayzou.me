import type { DecisionRecord, DecisionRef } from '../../shared/ai/contracts.js'
import { crossFacts } from '../../shared/ai/crossReferenceStudy.js'

export const crossHost = '/posts/ai/aju-article-lookup/'
const { sample, method, result, replay, timeout, policy } = crossFacts
export const crossRecords = [
  {
    id: 'crossResults', kind: '历史实验', title: '沿引用补查的收益',
    answer: '相对固定分解，按需补查**多答全 4 题**。本机 Qwen3.5-35B-A3B 8bit 跑同一批 10 题，单次检索、固定分解、按需补查分别答全 1、3、7 题。只有 7 题有答案。\n\n新增的 4 题都沿明确引用找到了缺少的条款。只看预留的 5 题，固定分解答全 0 题，补查答全 3 题。',
    limit: '计分要求原句齐全、对象和值正确。模型 7 次都选查找，始终查找的替身回放结果相同。这 4 题不能单独算作模型判断的贡献。',
    evidence: [result, sample, method, replay],
  },
  {
    id: 'crossReplay', kind: '历史实验', title: '模型判断与始终查找',
    answer: '这组题里，**没观察到模型判断比始终查找更好**。本机 Qwen3.5-35B-A3B 8bit 的 7 次决策全选了查找。换成始终查找的替身，同一批 10 题的回答、新增原文、查找次数和停止原因逐题相同。\n\n固定分解只核对已知的两方，答全 3 题。沿引用补查答全 7 题，多答全 4 题。始终查找也会读那条引用，和固定分解是两种不同的对照。',
    limit: '回放只验证这批题上的行为。要判断模型何时值得用，还需要加入无需查找或意图不清的问题。',
    evidence: [replay, method, result, sample],
  },
  {
    id: 'crossDefault', kind: '本站实现', title: '阿橘的补查开关',
    answer: '本站代码里的模型补查**默认关闭**（`AI_CROSS_REFERENCE`）。已知两方的固定比较仍可直接使用。\n\n本机 10 题中，Qwen3.5-35B-A3B 8bit 沿引用补查，比固定分解多答全 4 题（3 → 7）。但模型 7 次都选查找，始终查找的替身回放结果相同。另一套 Qwen2.5-32B-Instruct 8bit 配置在 5 秒限制下 7 次全部超时。',
    limit: '这组结果能说明补齐原文的价值，尚未证明模型判断有额外收益。无法据此确认线上开关或节省的费用。',
    evidence: [policy, result, replay, timeout, sample, method],
  },
] satisfies DecisionRecord[]

export function crossRecord(id: DecisionRef['id']) {
  return crossRecords.find(item => item.id === id)
}

// “补查” also occurs in the article on full context and in its sampling-rate example.
// Short follow-ups only inherit a verified subject, never a result or a configuration value.
export function crossSubject(q: string, last?: DecisionRef['id']) {
  const follow = last && crossRecord(last)
  const named = /补查|沿引用|交叉引用|ai_cross_reference/.test(q)
  const comparison = /始终查找|总是查找|每次都查|固定查找|按规则查|直接查找/.test(q)
  if (/教程|采样率|采样题|全文|客服工作台|语序|调研台/.test(q) && !/ai_cross_reference/.test(q)) return
  if (comparison && (follow || /模型|判断|决策|替身|回放/.test(q))) return 'crossReplay'

  const short = q.replace(/^(?:那|所以|具体|到底|实际上)?[，,]?(?:当时|现在|这次|目前|如今|后来|一共|总共|线上)?/, '')
  if (!named && !follow) return
  if (/替身|回放|模型判断/.test(q) && (named || /^(?:换成|用|靠|让)?(?:替身|回放|模型判断)/.test(short))) return 'crossReplay'
  const policy = /开关|开启|开了|打开了|启用|上线|关了|关闭|没开|超时|另一套|失败配置|ai_cross_reference/
  if (named && (policy.test(q) || /默认|为什么不/.test(q))) return 'crossDefault'
  if (follow && /^(?:为何|为什么|为啥|是不是|有没有|还|默认|模型|另一套配置|另一套模型){0,3}(?:开关|开启|关闭|(?:没|未|不)?[开关](?:着|了|吗|呢|的|[?？]|$)|启用|上线|超时|失败|另一套|qwen2\.5)/.test(short)) return 'crossDefault'
  if (/答对|答全|答完|多[了出]?几(?:道)?题|几道题|多少题|保留题|多[了出]?多少|提升|多找|成绩|效果|准确率|收益/.test(q)
    && (named || /^(?:多|答|比|有多少|几道题|多少题|固定分解|只看|保留题|模型多)/.test(short))) return 'crossResults'
  if (named && /阿橘|本站|jay|实验|试验|实测|配置|评测|取舍|对照|结果/.test(q)) return 'crossDefault'
  if (follow && /^(?:怎么|如何|什么|哪个|用的|用什么|有多少)?(?:样本|计分|题集|配置|环境|证据|原文|依据|出处|限制|对照)/.test(short)) return follow.id
}
