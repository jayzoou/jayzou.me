import { isDeepStrictEqual } from 'node:util'
import { crossHost, crossRecord, crossSubject } from './crossDecisions.js'
import type { DecisionCard, DecisionRef, Knowledge } from '../../shared/ai/contracts.js'
import { changesTopic, textOnly } from './chatReference.js'

type Context = { previousDecision?: DecisionRef; correction?: DecisionRef }
type Reply = { text: string; card?: DecisionCard }
type Id = DecisionRef['id']

// Choose the subject before looking at isolated terms like "RAG" or numbers like "四个".
function subject(q: string, last?: Id): Id | undefined {
  if (/^(?:请|帮我)?(?:推荐|列出|打开|带我去)|^(?:有哪些|rag有哪些).*文章/.test(q)) return
  const cross = crossSubject(q, last)
  if (cross) return cross
  const site = /阿橘|本站|这个博客|这个网站|站内/.test(q)
  const author = site || /jay/.test(q)
  if (/向量|pgvector|embedding/.test(q)) {
    if (/教程|教学|图书馆|示例/.test(q) && /存|数据库|向量列|pgvector|表结构/.test(q)) return 'tutorial'
    if (site || last === 'site' || (author && /文章|检索|搜索/.test(q))) return 'site'
  }
  if (/调研台|仓库盘点/.test(q)) {
    if (/四个|七个|[47]个?|候选|组件数|计数|数量/.test(q)) return 'candidates'
    if (/agent|通用|自己|自写|工具|审批|继续|恢复|为什么|取舍/.test(q)) return 'agent'
  }
  const lookup = /rag|找文章|检索|语序实验|搜文章/.test(q)
  if ((author || lookup) && /找错文章|搜错文章|评测污染|测试例词|重复问句|检索污染/.test(q)) return 'ranking'
  if ((author || /语序实验/.test(q)) && lookup && /第二名|排名|排查|排到第二/.test(q)) return 'ranking'
  if (/语序|词序/.test(q) && /识别|生成请求|实验|模型|文章|阿橘|rag/.test(q)) return 'order'
  if (author && /多(?:调|发|请求)|额外|省了?一次|少了?一次/.test(q) && /模型|生成请求/.test(q)) return 'order'
  if (/采样率|采样题|客服工作台/.test(q) && /答错|排查|补查|检索|截断|输出上限/.test(q)) return 'sampling'
  if (/全文/.test(q) && /检索|rag/.test(q) && /jay|取舍|怎么选|对照|对比|实验|什么时候|输入量|中位数/.test(q)) return 'context'
  if (!last) return
  if (last === 'site' && /^那?(?:rag)?(?:教程|教学项目)(里|中)?呢/.test(q)) return 'tutorial'
  if (last === 'tutorial' && /^那?(?:本站|阿橘|博客)呢/.test(q)) return 'site'
  if (last === 'order' && /排名|第二名|找错/.test(q)) return 'ranking'
  if (last === 'candidates' && /通用agent/.test(q)) return 'agent'
  if (last === 'candidates' && /全仓|仓库|扫描|候选/.test(q)) return last
  if (/^(?:那|这次|刚才|所以|再|能|有|怎么|给|具体|换|还).{0,10}(?:依据|证据|出处|限制|范围|结论|复查|验证|核对|实验|适用|说法)/.test(q)
    || /^(?:然后呢|出处呢|为什么|具体点|有何限制|再说一遍)[?？。]*$/.test(q)) return last
}

export function engineeringReply(snapshot: Knowledge, query: string, context: Context = {}): Reply | undefined {
  const q = query.replace(/\s/g, '').toLowerCase()
  const { correction, previousDecision } = context
  const previous = changesTopic(q) ? undefined : previousDecision
  const target = subject(q, previous?.id)
  const restricted = /未公开|没(?:有)?公开|私下|内心|动机|隐情|真正的?(?:动机|原因)|老板|领导|公司要求|绩效|kpi|商业机密/.test(q)
  const metrics = /省了?多少|线上.*(?:节省|省下|省了|省掉)|节省.*(?:钱|费用|成本)|(?:线上|生产环境).*(?:多少|费用|规模|成本|流量|用户|请求量)|日活|账单|qps/.test(q)
  if ((restricted || metrics) && (correction || target || previous || /jay|阿橘|本站|补查|交叉引用/.test(q))) {
    if (restricted) return { text: '公开记录没有披露这类个人动机或内部情况，不能据此推断 Jay 的想法。' }
    return { text: '没有公开的线上用量和账单，无法核实线上规模或节省的费用。' }
  }
  const id = correction?.id ?? target
  if (!id) return
  const { version } = snapshot
  if ((correction && correction.version !== version) || (!correction && previous && previous.version !== version
    && (id === previous.id || (crossRecord(id) && crossRecord(previous.id)))))
    return { text: '这条出处的知识版本已变化，请刷新后重新核对原文。' }

  const entries = snapshot.articles.flatMap(article => (article.decisions ?? []).map(record => ({ article, record })))
  const records = entries.flatMap(({ article, record }) => {
    const study = crossRecord(record.id)
    if (study) {
      if (article.path !== crossHost || !isDeepStrictEqual(study, record)
        || entries.filter(other => other.record.id === record.id).length !== 1) return []
      return [{ ...record, path: '/projects/' }]
    }
    if (record.id !== 'site' && !record.evidence.every(item => article.sections.some(section =>
      section.anchor === item.anchor && (item.label === '请求计数' || section.text.includes(item.quote))))) return []
    return [{ ...record, path: article.path }]
  })
  const entry = records.find(record => record.id === id)
  if (!entry) return { text: '当前版本缺少对应的公开原文或记录，无法核实这项工程取舍。' }
  const { answer, limit, ...selected } = entry
  const alternatives = records.filter(record => record.id !== id).map(({ id, path, kind, title, evidence }) =>
    ({ id, path, kind, title, preview: evidence[0]! }))
  const why = id === 'site' && /为什么|为何|原因|怎么没/.test(q)
  const caveat = why ? '公开资料只说明了当前实现，没有披露放弃其他方案的原因。' : limit
  const prefix = correction && id !== target
    ? '已改用「' + entry.title + '」。这份材料只支持下面的结论，不能替原问题作证。\n\n' : ''
  const plain = textOnly(query)
  return {
    text: prefix + answer + '\n\n' + caveat,
    card: plain ? undefined : { ...selected, version, alternatives },
  }
}
