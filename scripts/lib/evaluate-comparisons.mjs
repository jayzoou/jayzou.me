import assert from 'node:assert/strict'
import { compareEvidence, checkSampling } from '../../server/src/comparison.ts'
import { sectionSearch } from '../../server/src/retrieval.ts'
import { supplement, supplementLimits } from '../../server/src/supplement.ts'
import { versionedSource } from '../../server/src/knowledge.ts'
import { example, fixedCases, holdout } from './comparison-cases.mjs'

export function material({ title, heading, excerpt, target }) {
  const article = (name, heading, text, id) => ({ title: name, category: '练习', description: '',
    path: '/posts/demo/' + id + '/', sections: [{ anchor: 'heading-1', heading, text }] })
  return { version: 'public-comparison-1', articles: [
    article(title, heading, excerpt, 'policy'), ...(target ? [article(...target, 'exception')] : []),
  ] }
}

const methods = ['single', 'fixed', 'review']
const rounds = ms => Math.round(ms * 1000) / 1000

// No trial result switches on the site's provider. A model must be tested separately.
export function gate(rows) {
  const decisions = rows.filter(row => row.method === 'review' && row.held)
  const fixed = rows.filter(row => row.method === 'fixed' && row.held && row.complete).length
  const correct = decisions.filter(row => row.complete).length
  const errors = decisions.filter(row => row.wrong).length
  const within = decisions.length === holdout.length && decisions.every(row =>
    row.calls <= 1 && row.tools <= 1 && row.microCny <= supplementLimits.microCny &&
    row.elapsed <= supplementLimits.milliseconds && !['timeout', 'unavailable', 'quota', 'invalid', 'cancelled'].includes(row.reason))
  return { fixed, correct, errors, within, eligible: within && !errors && correct > fixed }
}

export async function evaluateComparisons(knowledge, options) {
  const rows = []
  // The ablation measures extractive answers. All three arms use the same
  // public snapshot and score complete coverage plus the correct assignment.
  const search = (k, question) => sectionSearch(k, question)[0]
  search(knowledge, fixedCases[0][0]) // exclude lazy index construction
  for (const [question, expected] of fixedCases) {
    const first = search(knowledge, question)
    const single = expected.filter(word => first?.excerpt.includes(word))
    for (const method of methods) {
      const start = performance.now()
      const answer = method === 'single' ? search(knowledge, question) : compareEvidence(knowledge, question)
      const elapsed = rounds(performance.now() - start)
      const quotes = method === 'single' ? [answer?.excerpt ?? ''] : answer.comparison.groups.map(g => g.choices.find(c => c.id === g.selected)?.quote ?? '')
      const proofs = expected.filter((word, i) => (quotes[method === 'single' ? 0 : i] ?? '').includes(word))
      const complete = proofs.length === expected.length
      if (method !== 'single') {
        assert.ok(complete, question)
        assert.match(answer.text, /【1】.*【2】/s)
        if (question.includes('取消')) assert.match(answer.text, /用户取消.*cancelled 结束【1】.*单工具超时.*下一步【2】/s)
        if (question.includes('检索')) assert.match(answer.text, /阿橘.*BM25.*【1】.*教程.*余弦距离.*【2】/s)
        if (question.includes('采样率')) {
          assert.match(answer.text, /普通商城.*100%【1】.*客服工作台.*10%【2】/s)
          assert.equal(checkSampling(quotes, [10, 10]), 'unsupported')
          assert.equal(checkSampling(quotes, [100, 10]), 'supported')
        }
      }
      rows.push({ question, method, complete, answer: method === 'single' ? quotes[0] : answer.text,
        proofs, added: proofs.filter(word => !single.includes(word)), elapsed, calls: 0, tools: 0, microCny: 0,
        reason: complete ? 'complete' : 'missing' })
    }
  }
  for (const item of [example, { ...example, target: undefined, expected: null }, ...holdout]) {
    const k = material(item)
    k.articles.push(...knowledge.articles)
    const { question, expected } = item
    search(k, question)
    for (const method of methods) {
      const start = performance.now()
      const first = search(k, question)
      assert.equal(first?.excerpt, item.excerpt)
      // A single known subject. The fixed pass cannot invent a condition.
      const sources = [versionedSource(k, first)]
      const result = method === 'review' ? await supplement(k, question, sources, options) : undefined
      const elapsed = rounds(performance.now() - start)
      const added = result?.sources.slice(1).map(s => s.excerpt) ?? []
      const correct = !!expected && added.length === 1 && added[0] === item.target[2] && result.text.includes(expected)
      const wrong = !!added.length && !correct
      const reason = result?.trace.reason ?? 'missing'
      rows.push({ question, method, answer: result?.text ?? '只有交叉引用，尚缺原文。', proofs: [item.excerpt, ...added],
        held: holdout.includes(item), answerable: !!expected, complete: correct, wrong,
        added, calls: 0, tools: 0, microCny: 0, ...result?.trace, elapsed, reason })
      if (!options.review && method === 'review') assert.equal(reason, 'unavailable')
    }
  }
  return rows
}
