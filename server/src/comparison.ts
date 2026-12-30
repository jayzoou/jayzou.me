import { createHash } from 'node:crypto'
import { comparesSiteRetrieval } from '../../shared/ai/discovery.js'
import { verifications } from '../../shared/ai/activities.js'
import { sourceReference, type CompareCard, type CompareEdit, type CompareProof, type Knowledge } from '../../shared/ai/contracts.js'
import { articleSource, versionedSource } from './knowledge.js'
import { passages } from './passages.js'
import { textOnly } from './chatReference.js'
import { verificationIntent, verificationRef } from './verification.js'

const agent = verifications.timeout
const tutorial = verifications.library.path
const sampling = '/posts/ai/full-context-or-retrieval/'
type Candidate = CompareProof & { claim: string; offset: number }
type Group = { label: string; choices: Candidate[] }
type Plan = { kind: 'agent' | 'retrieval' | 'sampling'; groups: [Group, Group] }

// Each alternative must support its own wording. A section title, or a nearby
// sentence mentioning the same number, is never sufficient on its own.
function planFor(knowledge: Knowledge, question: string): Plan | undefined {
  const q = question.normalize('NFKC').toLowerCase().replace(/\s+/g, '')
  if (/^(?:请|帮我)?(?:推荐|打开|进入|带我去|列出)|有哪些.*文章|线上|账单|未公开|动机|qps/.test(q)) return
  const id = (path: string, anchor: string, quote: string) =>
    createHash('sha256').update(JSON.stringify([path, anchor, quote])).digest('hex').slice(0, 24)
  function match(path: string, anchor: string, sentence: RegExp, claim: string): Candidate[] {
    const article = knowledge.articles.find(a => a.path === path)
    const section = article?.sections.find(s => s.anchor === anchor)
    const quote = section?.text.match(sentence)?.[0]
    if (!article || !section || !quote) return []
    const passage = passages(section.text).find(block => block.includes(quote))
    const location = passage ? sourceReference(versionedSource(knowledge, articleSource(article, section, passage)))
      : { path, anchor, version: knowledge.version }
    return [{ id: id(path, anchor, quote), offset: section.text.indexOf(quote), heading: section.heading, quote, location, claim }]
  }

  if (/(?:工具|agent).*超时|tool_timeout|单次超时|^超时|用户取消.*超时/.test(q)
    && /取消|cancelled/.test(q) && /区别|差异|不同|比较|对比|分别|各自|vs|和|与/.test(q)) {
    return { kind: 'agent', groups: [
      { label: '用户取消', choices: [
        ...match(agent.path, agent.anchor, /用户取消整项任务后，助手不用再问模型如何处理这次失败。[^。]*。[^。]*以 cancelled 结束。/,
          '整项任务停止。即使探针报 TOOL_TIMEOUT，外层仍以 cancelled 结束'),
        ...match(agent.path, 'agent-check', /用户没有取消、用量还在预算内、步数也没用完，程序才向模型发出下一次请求。/,
          '用户已经取消，循环不能再向模型发出下一次请求'),
      ] },
      { label: '单工具超时', choices: match(agent.path, agent.related,
        /慢工具超时，就把取消信号发给工具。任务仍有效时，模型可以根据这次错误决定下一步。/,
        '取消这次工具调用。只要任务仍有效，模型可以根据错误决定下一步') },
    ] }
  }
  if (comparesSiteRetrieval(q)) {
    const item = knowledge.articles.flatMap(a => a.decisions ?? []).find(d => d.id === 'site')
      ?.evidence.find(e => e.anchor === 'bm25' && /倒排索引与 BM25/.test(e.quote) && e.quote.includes('没有使用向量数据库'))
    return { kind: 'retrieval', groups: [
      { label: '阿橘查站内文章', choices: item ? [{ id: id('inside', item.anchor, item.quote), heading: item.label,
        quote: item.quote, offset: 0, location: 'bm25', claim: '章节检索使用倒排索引与 BM25，部分问题走关键词匹配，没有使用向量数据库' }] : [] },
      { label: 'RAG 教程', choices: [
        ...match(tutorial, 'rag-retrieve', /按余弦距离升序排列。第四个绑定参数 k 控制最多取回多少行。/,
          '向量检索按余弦距离升序排列，最多取回 k 条'),
        ...match(tutorial, 'rag-schema', /查询时，数据库用这一列里的向量找出和问题相近的片段。[^。]*vector 列。/,
          '数据库用片段的向量列查找和问题相近的片段'),
      ] },
    ] }
  }
  if (/大促/.test(q) && /普通商城|普通页面/.test(q) && /客服工作台/.test(q) && /采样|上报|10%/.test(q)) {
    return { kind: 'sampling', groups: [
      { label: '普通商城 · 大促期间', choices: [
        ...match(sampling, 'heading-0', /生产环境默认采样 10%。\s*大促期间（以运营日历为准）调整为 100%。/,
          '从生产环境默认的 10% 调整为 100%'),
        ...match(sampling, 'heading-4', /把“大促期间”连到“调整为 100%”/, '适用大促规定，调整为 100%'),
      ] },
      { label: '客服工作台 · 大促期间', choices: [
        ...match(sampling, 'heading-0', /客服工作台的错误上报采样率不适用大促 100% 规则，固定为 10%。/,
          '不适用大促规则，固定为 10%'),
        ...match(sampling, 'heading-4', /把“客服工作台”连到“不适用大促 100% 规则，固定为 10%”/,
          '不适用大促规则，固定为 10%'),
      ] },
    ] }
  }
}

// Check the condition and the applicable value together, not just the existence of a citation.
export function checkSampling(quotes: readonly (string | undefined)[], values: readonly number[]) {
  if (!quotes[0] || !quotes[1]) return 'missing'
  const rates = [quotes[0].match(/调整为 (\d+)%/), quotes[1].match(/固定为 (\d+)%/)]
  if (rates.some(rate => !rate)) return 'missing'
  return rates.every((rate, i) => Number(rate?.[1]) === values[i]) ? 'supported' : 'unsupported'
}

// Count the union of two ranges only within the same published section.
// The display keeps the individual quotes so each claim remains auditable.
function pairBytes(a?: Candidate, b?: Candidate) {
  const total = Buffer.byteLength(a?.quote ?? '') + Buffer.byteLength(b?.quote ?? '')
  if (!a || !b || a.location === 'bm25' || b.location === 'bm25'
    || a.location.path !== b.location.path || a.location.anchor !== b.location.anchor) return total
  const start = Math.max(a.offset, b.offset)
  const end = Math.min(a.offset + a.quote.length, b.offset + b.quote.length)
  return start >= end ? total : total - Buffer.byteLength(a.quote.slice(start - a.offset, end - a.offset))
}

export function compareEvidence(knowledge: Knowledge, question: string, edit?: CompareEdit, limit = 1200) {
  const plan = planFor(knowledge, question)
  if (!plan) return
  const { version } = knowledge
  const plain = textOnly(question)
  const groups = plan.groups
  const choices = groups.map(({ choices }, i) => edit ? choices.filter(c => c.id === edit.picks[i]) : choices)
  if (edit && (edit.version !== version || edit.picks.some((pick, i) => pick !== null && !choices[i]?.length)))
    return { text: '所选依据已失效，请按当前版本重新提问。' }

  // For two small groups, try every allowed pair before dropping a subject.
  // Among equally complete pairs keep the editorial order. Explicit removals stick.
  const pairs = [...choices[0]!, undefined].flatMap(a => [...choices[1]!, undefined].map(b => [a, b]))
  const chosen = pairs.filter(([a, b]) => pairBytes(a, b) <= limit)
    .sort((a, b) => b.filter(Boolean).length - a.filter(Boolean).length)[0] ?? []
  let number = 0
  const lines = groups.map(({ label }, i) => {
    const item = chosen[i]
    if (!item && choices[i]?.length) return label + '的原文超出本轮预算，暂不判断。'
    if (!item) return label + (edit?.picks[i] === null && groups[i]?.choices.length ? '的依据已移除，暂不判断。' : '缺少可核实的原文，暂不判断。')
    return label + '，' + item.claim + (plain ? '' : '【' + ++number + '】') + '。'
  })
  function row(group: Group, i: number) {
    return { label: group.label, selected: chosen[i]?.id ?? null, choices: group.choices.map(({ id, heading, quote, location }) =>
      ({ id, heading, quote, location })) }
  }
  const comparison: CompareCard = { version, groups: [row(groups[0], 0), row(groups[1], 1)] }
  const check = plan.kind === 'sampling' && /两个\s*10[%％]|都(?:是|为|报)?\s*10[%％]/.test(question)
    ? checkSampling(chosen.map(c => c?.quote), [10, 10]) : undefined
  if (check === 'unsupported') lines.unshift('两条规定都在，两个 10% 的结论缺少原文支持。请核对普通商城适用的时间条件。')
  // A site record has no article path. Never shift the second item's ordinal into its slot.
  const references = chosen.some(c => c?.location === 'bm25') ? []
    : chosen.flatMap(c => c && c.location !== 'bm25' ? [c.location] : [])
  const verify = plan.kind === 'agent' && chosen.every(Boolean) && verificationIntent(question)
    && references.some(s => s.anchor === agent.anchor) ? verificationRef(agent, version) : undefined
  return { text: lines.join('\n\n'), comparison: plain ? undefined : comparison, check,
    references, verification: plain ? undefined : verify }
}
